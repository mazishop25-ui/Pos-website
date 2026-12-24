import { Router } from 'express';
import crypto from 'node:crypto';
import { z } from 'zod';
import { prisma } from '../server.js';
import { requireAuth, requireCompany } from '../middleware/auth.js';
export const storeRouter = Router();
storeRouter.use(requireAuth);
// Company-only lookup: replace adapter with the real Admin Panel API contract after docs/credentials are supplied.
storeRouter.get<{ storeId: string }>('/lookup/:storeId', requireCompany, async (req,res) => {
  const storeId = req.params.storeId;
  const local = await prisma.store.findUnique({where:{id:storeId}});
  if (local) return res.json({store:local,source:'pos-cache'});
  if (!process.env.ADMIN_API_BASE_URL || !process.env.ADMIN_API_TOKEN) return res.status(424).json({error:'Admin Panel API is not configured. Store cannot be verified yet.'});
  try {
    const r = await fetch(`${process.env.ADMIN_API_BASE_URL}/stores/${encodeURIComponent(storeId)}`,{headers:{Authorization:`Bearer ${process.env.ADMIN_API_TOKEN}`}});
    if (!r.ok) return res.status(r.status).json({error:'Admin Panel did not verify this Store ID'});
    const data = await r.json() as {id?:string;store_id?:string;name?:string;store_name?:string;zone?:string};
    const id = data.id || data.store_id; const name = data.name || data.store_name;
    if (!id || !name || id !== storeId) return res.status(502).json({error:'Unexpected Admin Panel store response'});
    const store = await prisma.store.upsert({where:{id},create:{id,name,zone:data.zone},update:{name,zone:data.zone}});
    res.json({store,source:'admin-panel'});
  } catch { res.status(502).json({error:'Could not reach Admin Panel API'}); }
});
// One-time company provisioning token; the plaintext is returned once only.
storeRouter.post('/provision-code', requireCompany, async (_req,res) => {
  const raw = crypto.randomBytes(32).toString('hex');
  await prisma.provisioningCode.create({data:{codeHash:crypto.createHash('sha256').update(raw).digest('hex'),expiresAt:new Date(Date.now()+15*60*1000)}});
  res.status(201).json({code:raw,expiresInMinutes:15,note:'Show once. Never store or share in a public repository.'});
});
storeRouter.post('/connect', requireAuth, async (req,res) => {
  const parsed = z.object({storeId:z.string().min(2),provisioningCode:z.string().min(32)}).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({error:'Store ID and one-time provisioning code required'});
  const hash=crypto.createHash('sha256').update(parsed.data.provisioningCode).digest('hex');
  const code=await prisma.provisioningCode.findUnique({where:{codeHash:hash}});
  if (!code || code.usedAt || code.expiresAt < new Date()) return res.status(401).json({error:'Provisioning code invalid, expired or already used'});
  const store=await prisma.store.findUnique({where:{id:parsed.data.storeId}});
  if (!store) return res.status(404).json({error:'Store must first be verified by company from Admin Panel'});
  await prisma.$transaction([prisma.provisioningCode.update({where:{id:code.id},data:{usedAt:new Date()}}),prisma.userStore.upsert({where:{userId_storeId:{userId:req.user!.sub,storeId:store.id}},create:{userId:req.user!.sub,storeId:store.id},update:{}})]);
  res.json({connected:true,store:{id:store.id,name:store.name}});
});
storeRouter.get('/', requireAuth, async(req,res)=>{
  const ids=req.user!.role==='COMPANY_ADMIN'||req.user!.role==='COMPANY_OPERATOR'?undefined:req.user!.storeIds;
  res.json(await prisma.store.findMany({where:ids?{id:{in:ids}}:{},orderBy:{name:'asc'}}));
});
