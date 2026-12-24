import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../server.js';
import { requireAuth } from '../middleware/auth.js';
export const inventoryRouter=Router(); inventoryRouter.use(requireAuth);
function canAccess(req:any,storeId:string){return ['COMPANY_ADMIN','COMPANY_OPERATOR'].includes(req.user.role)||req.user.storeIds.includes(storeId)}
inventoryRouter.get('/:storeId/summary',async(req,res)=>{const storeId=req.params.storeId;if(!canAccess(req,storeId))return res.sendStatus(403);const [products,units]=await Promise.all([prisma.storeProduct.count({where:{storeId,listed:true}}),prisma.inventoryUnit.groupBy({by:['status'],where:{storeId},_count:{_all:true}})]);res.json({products,stock:units.reduce((a,x)=>({...a,[x.status]:x._count._all}),{} as Record<string,number>)})});
inventoryRouter.get('/:storeId/units',async(req,res)=>{const storeId=req.params.storeId;if(!canAccess(req,storeId))return res.sendStatus(403);const rows=await prisma.inventoryUnit.findMany({where:{storeId},include:{product:true},orderBy:{receivedAt:'desc'},take:500});res.json(rows)});
// RECEIVE creates a unique internal unit label. SELL/AUDIT must scan that generated label, not the common manufacturer barcode.
inventoryRouter.post('/:storeId/scan',async(req,res)=>{
 const storeId=req.params.storeId;if(!canAccess(req,storeId))return res.sendStatus(403);
 const p=z.object({mode:z.enum(['RECEIVE','SELL','AUDIT']),code:z.string().min(2),productId:z.string().optional()}).safeParse(req.body);if(!p.success)return res.status(400).json({error:'Invalid scan payload'});
 const {mode,code,productId}=p.data;
 if(mode==='RECEIVE'){
  if(!productId)return res.status(400).json({error:'Select an Admin Panel product before receiving stock'});
  const linked=await prisma.storeProduct.findUnique({where:{storeId_productId:{storeId,productId}}});if(!linked)return res.status(404).json({error:'Product is not linked to this store'});
  const unit=await prisma.$transaction(async tx=>{const count=await tx.inventoryUnit.count({where:{storeId}});let unitCode=`MZ-${storeId.replace(/[^a-zA-Z0-9]/g,'').slice(-5)}-${String(count+1).padStart(6,'0')}`;while(await tx.inventoryUnit.findUnique({where:{unitCode}}))unitCode=`${unitCode}-X`;const u=await tx.inventoryUnit.create({data:{unitCode,storeId,productId}});await tx.scanEvent.create({data:{storeId,unitId:u.id,rawCode:code,mode,result:'UNIT_CREATED'}});return u;});return res.status(201).json({action:'UNIT_CREATED',unit});
 }
 const unit=await prisma.inventoryUnit.findUnique({where:{unitCode:code}});if(!unit||unit.storeId!==storeId)return res.status(404).json({error:'Unknown unit label. Scan the Mazi Shop unit QR/barcode.'});
 if(mode==='SELL'){
  if(unit.status!=='IN_STOCK')return res.status(409).json({error:`Unit already ${unit.status.toLowerCase()}; stock was not deducted again.`});
  const updated=await prisma.$transaction(async tx=>{const u=await tx.inventoryUnit.updateMany({where:{id:unit.id,status:'IN_STOCK'},data:{status:'SOLD',soldAt:new Date()}});if(!u.count)throw new Error('UNIT_ALREADY_CHANGED');await tx.scanEvent.create({data:{storeId,unitId:unit.id,rawCode:code,mode,result:'SOLD'}});return tx.inventoryUnit.findUnique({where:{id:unit.id},include:{product:true}})});return res.json({action:'SOLD',unit:updated});
 }
 await prisma.scanEvent.create({data:{storeId,unitId:unit.id,rawCode:code,mode,result:unit.status}});return res.json({action:'AUDIT',unit});
});
