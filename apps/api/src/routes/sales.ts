import { Router } from 'express';
import { prisma } from '../server.js';
import { requireAuth } from '../middleware/auth.js';
export const salesRouter=Router();salesRouter.use(requireAuth);
salesRouter.get('/:storeId',async(req,res)=>{const id=req.params.storeId;if(!(['COMPANY_ADMIN','COMPANY_OPERATOR'].includes(req.user!.role)||req.user!.storeIds.includes(id)))return res.sendStatus(403);res.json(await prisma.sale.findMany({where:{storeId:id},include:{lines:{include:{unit:{include:{product:true}}}}},orderBy:{createdAt:'desc'},take:100}));});
