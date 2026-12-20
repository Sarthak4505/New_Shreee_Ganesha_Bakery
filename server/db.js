import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import { createSeedData } from './seed.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.join(__dirname, 'data');
const LOCAL_DB_FILE = path.join(DATA_DIR, 'bakery-db.json');
const DB_CONFIG_FILE = path.join(DATA_DIR, 'db-config.json');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// Mongoose Schemas for optional MongoDB Atlas / Local MongoDB storage
const hotelSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    name: String,
    ownerName: String,
    phone: String,
    address: String,
    defaultLadi: { type: Number, default: 20 },
    createdAt: String,
  },
  { versionKey: false }
);

const hotelOrderSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    hotelId: String,
    hotelName: String,
    ladiQty: { type: Number, default: 0 },
    ratePerLadi: Number,
    ladiAmount: { type: Number, default: 0 },
    extraItems: [
      {
        productId: String,
        name: String,
        rate: Number,
        qty: Number,
        subtotal: Number,
      },
    ],
    itemsAmount: { type: Number, default: 0 },
    totalAmount: Number,
    phone: { type: String, default: '' },
    source: { type: String, default: 'owner' }, // 'hotel_portal' | 'owner'
    deliveryDate: String,
    deliverySlot: String,
    notes: String,
    status: String, // pending | accepted | rejected | delivered | verified
    paymentStatus: String, // unpaid | paid
    paymentMethod: String, // '' | cash | upi
    qrToken: String,
    createdAt: String,
    acceptedAt: String,
    deliveredAt: String,
    verifiedAt: String,
  },
  { versionKey: false }
);

const productSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    name: String,
    marathiName: String,
    category: String,
    rate: Number,
    unit: String,
    color: String,
    createdAt: String,
  },
  { versionKey: false }
);

const customerBillSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    customerName: String,
    customerPhone: String,
    items: [
      {
        productId: String,
        name: String,
        rate: Number,
        qty: Number,
        subtotal: Number,
      },
    ],
    totalAmount: Number,
    paymentMethod: String, // cash | upi
    cashReceived: Number,
    changeGiven: Number,
    status: String,
    createdAt: String,
  },
  { versionKey: false }
);

const eodSettlementSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    date: String,
    totalLadi: Number,
    ratePerLadi: Number,
    totalAmount: Number,
    hotelCount: Number,
    paymentMethod: String,
    cashReceived: Number,
    status: String,
    notes: String,
    settledAt: String,
  },
  { versionKey: false }
);

const notificationSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    type: String,
    title: String,
    message: String,
    orderId: String,
    hotelName: String,
    read: { type: Boolean, default: false },
    createdAt: String,
  },
  { versionKey: false }
);

const settingsSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    bakeryName: String,
    bakeryMarathiName: String,
    ownerName: String,
    phone: String,
    address: String,
    upiId: String,
    defaultLadiRate: Number,
    currency: String,
  },
  { versionKey: false }
);

const Models = {
  hotels: mongoose.models.Hotel || mongoose.model('Hotel', hotelSchema),
  hotelOrders: mongoose.models.HotelOrder || mongoose.model('HotelOrder', hotelOrderSchema),
  products: mongoose.models.Product || mongoose.model('Product', productSchema),
  customerBills: mongoose.models.CustomerBill || mongoose.model('CustomerBill', customerBillSchema),
  eodSettlements: mongoose.models.EodSettlement || mongoose.model('EodSettlement', eodSettlementSchema),
  notifications: mongoose.models.Notification || mongoose.model('Notification', notificationSchema),
  settings: mongoose.models.Settings || mongoose.model('Settings', settingsSchema),
};

class Database {
  constructor() {
    this.mode = 'local'; // 'local' | 'mongodb'
    this.mongoUri = '';
    this.lastError = null;
    this.connectedAt = null;
    this.localData = null;
  }

  readConfig() {
    try {
      if (fs.existsSync(DB_CONFIG_FILE)) {
        return JSON.parse(fs.readFileSync(DB_CONFIG_FILE, 'utf-8'));
      }
    } catch {
      // ignore corrupted config
    }
    return {
      mode: process.env.MONGODB_URI ? 'mongodb' : 'local',
      mongoUri: process.env.MONGODB_URI || '',
    };
  }

  writeConfig(cfg) {
    fs.writeFileSync(DB_CONFIG_FILE, JSON.stringify(cfg, null, 2), 'utf-8');
  }

  loadLocal() {
    if (!fs.existsSync(LOCAL_DB_FILE)) {
      const seeded = createSeedData();
      this.localData = seeded;
      this.saveLocal();
      return;
    }
    try {
      this.localData = JSON.parse(fs.readFileSync(LOCAL_DB_FILE, 'utf-8'));
    } catch {
      this.localData = createSeedData();
      this.saveLocal();
    }
  }

  saveLocal() {
    const tmp = `${LOCAL_DB_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.localData, null, 2), 'utf-8');
    fs.renameSync(tmp, LOCAL_DB_FILE);
  }

  async init() {
    this.loadLocal();
    const cfg = this.readConfig();
    this.mongoUri = cfg.mongoUri || '';
    if (cfg.mode === 'mongodb' && this.mongoUri) {
      try {
        await this.connectMongo(this.mongoUri, false);
        console.log('Connected to MongoDB successfully.');
      } catch (err) {
        this.lastError = err.message;
        this.mode = 'local';
        console.warn('MongoDB unavailable on startup; falling back to local DB:', err.message);
      }
    }
  }

  async testMongo(uri) {
    if (!uri || typeof uri !== 'string') {
      throw new Error('Please provide a valid MongoDB URI');
    }
    const conn = await mongoose.createConnection(uri, { serverSelectionTimeoutMS: 5000 }).asPromise();
    await conn.close();
    return true;
  }

  async connectMongo(uri, persist = true) {
    if (!uri || typeof uri !== 'string') {
      throw new Error('Please provide a valid MongoDB connection URI');
    }
    if (mongoose.connection.readyState === 1) {
      await mongoose.disconnect();
    }
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 6000 });
    this.mode = 'mongodb';
    this.mongoUri = uri;
    this.lastError = null;
    this.connectedAt = new Date().toISOString();

    // Seed MongoDB if it's brand new / empty
    const existingSettings = await Models.settings.findOne({ id: 'default' }).lean();
    if (!existingSettings) {
      await this.syncLocalToMongo();
    }

    if (persist) {
      this.writeConfig({ mode: 'mongodb', mongoUri: uri });
    }
  }

  async switchToLocal() {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
    this.mode = 'local';
    this.lastError = null;
    this.writeConfig({ mode: 'local', mongoUri: this.mongoUri });
  }

  async syncLocalToMongo() {
    if (mongoose.connection.readyState !== 1) {
      throw new Error('Not connected to MongoDB');
    }
    this.loadLocal();
    const collections = [
      'hotels',
      'hotelOrders',
      'products',
      'customerBills',
      'eodSettlements',
      'notifications',
    ];
    let synced = {};
    for (const col of collections) {
      const docs = this.localData[col] || [];
      for (const doc of docs) {
        await Models[col].findOneAndUpdate({ id: doc.id }, doc, { upsert: true, new: true });
      }
      synced[col] = docs.length;
    }
    if (this.localData.settings) {
      await Models.settings.findOneAndUpdate(
        { id: 'default' },
        { ...this.localData.settings, id: 'default' },
        { upsert: true, new: true }
      );
      synced.settings = 1;
    }
    return synced;
  }

  async syncMongoToLocal() {
    if (mongoose.connection.readyState !== 1) {
      throw new Error('Not connected to MongoDB');
    }
    const strip = (docs) => docs.map(({ _id, ...rest }) => rest);
    this.localData = {
      hotels: strip(await Models.hotels.find().lean()),
      hotelOrders: strip(await Models.hotelOrders.find().lean()),
      products: strip(await Models.products.find().lean()),
      customerBills: strip(await Models.customerBills.find().lean()),
      eodSettlements: strip(await Models.eodSettlements.find().lean()),
      notifications: strip(await Models.notifications.find().lean()),
      settings: (await Models.settings.findOne({ id: 'default' }).lean()) || this.localData.settings,
    };
    if (this.localData.settings && this.localData.settings._id) {
      delete this.localData.settings._id;
    }
    this.saveLocal();
    return {
      hotels: this.localData.hotels.length,
      hotelOrders: this.localData.hotelOrders.length,
      products: this.localData.products.length,
      customerBills: this.localData.customerBills.length,
      eodSettlements: this.localData.eodSettlements.length,
      notifications: this.localData.notifications.length,
    };
  }

  async getStatus() {
    const counts = {
      hotels: (await this.getAll('hotels')).length,
      hotelOrders: (await this.getAll('hotelOrders')).length,
      products: (await this.getAll('products')).length,
      customerBills: (await this.getAll('customerBills')).length,
      eodSettlements: (await this.getAll('eodSettlements')).length,
      notifications: (await this.getAll('notifications')).length,
    };
    const maskedUri = this.mongoUri
      ? this.mongoUri.replace(/\/\/([^:@]+):([^@]+)@/, '//$1:****@')
      : '';
    return {
      mode: this.mode,
      mongoConnected: this.mode === 'mongodb' && mongoose.connection.readyState === 1,
      mongoUri: maskedUri,
      hasSavedUri: Boolean(this.mongoUri),
      connectedAt: this.connectedAt,
      lastError: this.lastError,
      localDbPath: LOCAL_DB_FILE,
      counts,
    };
  }

  stripId(doc) {
    if (!doc) return doc;
    const { _id, ...rest } = doc;
    return rest;
  }

  async getAll(collection) {
    if (this.mode === 'mongodb' && mongoose.connection.readyState === 1) {
      const docs = await Models[collection].find().lean();
      return docs.map((d) => this.stripId(d));
    }
    return [...(this.localData[collection] || [])];
  }

  async getById(collection, id) {
    if (this.mode === 'mongodb' && mongoose.connection.readyState === 1) {
      const doc = await Models[collection].findOne({ id }).lean();
      return this.stripId(doc);
    }
    return (this.localData[collection] || []).find((item) => item.id === id) || null;
  }

  async insert(collection, item) {
    if (this.mode === 'mongodb' && mongoose.connection.readyState === 1) {
      const doc = await Models[collection].create(item);
      return this.stripId(doc.toObject());
    }
    if (!this.localData[collection]) this.localData[collection] = [];
    this.localData[collection].push(item);
    this.saveLocal();
    return item;
  }

  async update(collection, id, patch) {
    if (this.mode === 'mongodb' && mongoose.connection.readyState === 1) {
      const doc = await Models[collection]
        .findOneAndUpdate({ id }, { $set: patch }, { new: true })
        .lean();
      return this.stripId(doc);
    }
    const list = this.localData[collection] || [];
    const idx = list.findIndex((item) => item.id === id);
    if (idx === -1) return null;
    list[idx] = { ...list[idx], ...patch };
    this.saveLocal();
    return list[idx];
  }

  async remove(collection, id) {
    if (this.mode === 'mongodb' && mongoose.connection.readyState === 1) {
      const res = await Models[collection].deleteOne({ id });
      return res.deletedCount > 0;
    }
    const list = this.localData[collection] || [];
    const before = list.length;
    this.localData[collection] = list.filter((item) => item.id !== id);
    this.saveLocal();
    return this.localData[collection].length < before;
  }

  async getSettings() {
    if (this.mode === 'mongodb' && mongoose.connection.readyState === 1) {
      const doc = await Models.settings.findOne({ id: 'default' }).lean();
      return this.stripId(doc) || createSeedData().settings;
    }
    return this.localData.settings || createSeedData().settings;
  }

  async updateSettings(patch) {
    if (this.mode === 'mongodb' && mongoose.connection.readyState === 1) {
      const doc = await Models.settings
        .findOneAndUpdate({ id: 'default' }, { $set: { ...patch, id: 'default' } }, { upsert: true, new: true })
        .lean();
      return this.stripId(doc);
    }
    this.localData.settings = { ...this.localData.settings, ...patch, id: 'default' };
    this.saveLocal();
    return this.localData.settings;
  }

  async markAllNotificationsRead() {
    if (this.mode === 'mongodb' && mongoose.connection.readyState === 1) {
      await Models.notifications.updateMany({}, { $set: { read: true } });
      return true;
    }
    this.localData.notifications = (this.localData.notifications || []).map((n) => ({
      ...n,
      read: true,
    }));
    this.saveLocal();
    return true;
  }
}

export const db = new Database();
