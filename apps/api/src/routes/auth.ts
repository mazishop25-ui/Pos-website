import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { prisma } from '../server.js';
export const authRouter = Router();
authRouter.post('/login', async (req,res) => {
  const parsed = z.object({email:z.string().email(),password:z.string().min(8)}).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({error:'Valid email and password required'});
  const user = await prisma.user.findUnique({where:{email:parsed.data.email.toLowerCase()},include:{storeLinks:true}});
  if (!user || !user.active || !(await bcrypt.compare(parsed.data.password,user.passwordHash))) return res.status(401).json({error:'Invalid credentials'});
  const token = jwt.sign({sub:user.id,role:user.role,storeIds:user.storeLinks.map(x=>x.storeId)},process.env.JWT_SECRET!,{expiresIn:'8h'});
  res.json({token,user:{id:user.id,name:user.name,email:user.email,role:user.role,stores:user.storeLinks.map(x=>x.storeId)}});
});
