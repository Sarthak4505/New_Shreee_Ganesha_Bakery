export function createSeedData() {
  const now = new Date().toISOString();

  // Start clean with zero pre-filled hotel / order / settlement / notification data
  const hotels = [];
  const hotelOrders = [];
  const eodSettlements = [];
  const notifications = [];
  const customerBills = [];

  // Keep the bakery's default requested retail product items ready to use
  const products = [
    {
      id: 'prd-1',
      name: 'Bombay Khari',
      marathiName: 'बॉम्बे खारी',
      category: 'Khari',
      rate: 60,
      unit: '250g pack',
      color: '#E59A3D',
      createdAt: now,
    },
    {
      id: 'prd-2',
      name: 'Pej Khari',
      marathiName: 'पेज खारी',
      category: 'Khari',
      rate: 55,
      unit: '250g pack',
      color: '#D97706',
      createdAt: now,
    },
    {
      id: 'prd-3',
      name: 'Maska Butter',
      marathiName: 'मस्का बटर',
      category: 'Butter',
      rate: 50,
      unit: '200g pack',
      color: '#C96F1C',
      createdAt: now,
    },
    {
      id: 'prd-4',
      name: 'Jira Butter',
      marathiName: 'जिरा बटर',
      category: 'Butter',
      rate: 55,
      unit: '200g pack',
      color: '#B45309',
      createdAt: now,
    },
    {
      id: 'prd-5',
      name: 'Normal Butter',
      marathiName: 'नॉर्मल बटर',
      category: 'Butter',
      rate: 40,
      unit: '200g pack',
      color: '#D99B52',
      createdAt: now,
    },
    {
      id: 'prd-6',
      name: 'Toast',
      marathiName: 'टोस्ट',
      category: 'Toast & Rusk',
      rate: 45,
      unit: '250g pack',
      color: '#92400E',
      createdAt: now,
    },
    {
      id: 'prd-7',
      name: 'Nankatai',
      marathiName: 'नानकटाई',
      category: 'Biscuits',
      rate: 80,
      unit: '250g pack',
      color: '#A16207',
      createdAt: now,
    },
  ];

  const settings = {
    id: 'default',
    bakeryName: 'New Shree Ganesha Bakery',
    bakeryMarathiName: 'न्यू श्री गणेश बेकरी',
    ownerName: 'Bakery Owner',
    phone: '9822001122',
    address: 'Main Bazaar Road',
    upiId: 'newshreeganeshabakery@upi',
    defaultLadiRate: 14,
    currency: 'INR',
  };

  return {
    hotels,
    hotelOrders,
    products,
    customerBills,
    eodSettlements,
    notifications,
    settings,
  };
}
