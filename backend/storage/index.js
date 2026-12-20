import { ExcelStore } from './excelStore.js';
import { MongoStore } from './mongoStore.js';

// DATA_STORE=mongodb -> MongoDB Atlas (use on Vercel, together with MONGODB_URI)
// anything else      -> local Excel workbook (local development and the Render disk setup)
export const dataStore = process.env.DATA_STORE === 'mongodb' ? new MongoStore() : new ExcelStore();
