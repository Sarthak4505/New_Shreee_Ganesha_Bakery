# New Shree Ganesha Bakery (न्यू श्री गणेश बेकरी)

Full-stack **Bakery Owner Dashboard** (`/`) + separate mobile-first **Hotel Ordering Website** (`/hotel`) connected in real-time.

## Two Connected Websites

1. **Bakery Owner Dashboard (`/`)** — *Only for you (works on PC & multiple phones)*
   - Accept / Reject incoming hotel orders with live sound notifications
   - Generate unique **Delivery QR Scanner** & get real-time alerts when scanned
   - **Day / Week / Month Graphs** per hotel or all hotels
   - **End-of-Day Costing** (₹14/ladi + extra items) with auto **UPI Scanner** & Cash option
   - **Customer Billing (POS)** with **Add Item** (permanent save) — Bombay Khari, Pej Khari, Maska Butter, Jira Butter, Normal Butter, Toast, Nankatai
   - **History + CSV Export** and **MongoDB Settings**

2. **Hotel Owner Website (`/hotel`)** — *Simple ordering page strictly for hotels*
   - Hotels select/enter their name, choose **Ladi Pav** qty + **Other Bakery Items** (Khari, Butter, Toast, Nankatai, plus any item you add!), and click **Place Order**
   - Instantly sends order to your Owner Dashboard with real-time alert + chime
   - Live status tracker updates automatically when you click **Accept**, **Reject**, or **Complete & Generate QR**

## Multi-Phone Access

- **Same Wi-Fi / Mobile Hotspot (Instant!):**
  - The server binds to `0.0.0.0:3001`.
  - Click **Share /hotel** inside the Owner Dashboard to get the exact Wi-Fi URL, QR code, and WhatsApp share link!
- **Global Internet (Any phone on 4G/5G anywhere):**
  1. Upload this folder to GitHub.
  2. Create a free cluster on [MongoDB Atlas](https://www.mongodb.com/atlas) and copy your `MONGODB_URI`.
  3. Deploy on [Render](https://render.com) using the included `render.yaml` and paste `MONGODB_URI`.
  4. Share `https://<your-app>.onrender.com/hotel` with all hotels and use `https://<your-app>.onrender.com` on your phones!
