import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { PrismaClient } from '@prisma/client';
import { authRouter } from './routes/auth.js';
import { storeRouter } from './routes/stores.js';
import { inventoryRouter } from './routes/inventory.js';
import { salesRouter } from './routes/sales.js';

export const prisma = new PrismaClient();
const app = express();
app.use(helmet());
app.use(cors({ origin: process.env.WEB_ORIGIN?.split(',') ?? 'http://localhost:5173' }));
app.use(express.json({ limit: '1mb' }));
app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'mazishop-pos-api' }));
app.use('/api/auth', authRouter);
app.use('/api/stores', storeRouter);
app.use('/api/inventory', inventoryRouter);
app.use('/api/sales', salesRouter);
app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err); res.status(500).json({ error: 'Internal server error' });
});
const port = Number(process.env.PORT || 4000);
app.listen(port, () => console.log(`MaziShop POS API listening on ${port}`));
