import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { authRouter } from './routers/auth.router';

const app = express();
const PORT = process.env.PORT || 3002;

app.use(helmet());
app.use(cors());
app.use(express.json());

app.use('/auth', authRouter);

app.get('/health', (req, res) => res.status(200).json({ status: 'ok' }));

app.listen(PORT, () => {
    console.log(`[IntegrationService] Running on port ${PORT}`);
});
