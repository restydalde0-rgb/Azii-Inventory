export const categories = [
  "Pets",
  "Eggs",
  "Vehicles",
  "Strollers",
  "Toys",
  "Pet Wear",
  "Gifts / Boxes",
  "Food / Potions",
  "Miscellaneous",
] as const;

export const rarities = [
  "Common",
  "Uncommon",
  "Rare",
  "Ultra-Rare",
  "Legendary",
] as const;

export const itemStatuses = [
  "In Stock",
  "Listed",
  "Reserved",
  "Sold",
  "Traded",
] as const;

export type Category = (typeof categories)[number];
export type Rarity = (typeof rarities)[number];
export type ItemStatus = (typeof itemStatuses)[number];

export type InventoryItem = {
  id: string;
  category: Category;
  subtype: string;
  name: string;
  rarity: Rarity | "";
  quantity: number;
  acquisitionCost: number;
  targetPrice: number;
  minPrice: number;
  source: string;
  status: ItemStatus;
  notes: string;
  variant: string;
  age: string;
  fly: boolean;
  ride: boolean;
  neon: boolean;
  mega: boolean;
  noPotion: boolean;
  favorite: boolean;
  limited: boolean;
  availability: string;
  proofName: string;
  proofUrl: string;
  createdAt: string;
};

export type Transaction = {
  id: string;
  type: "Sale" | "Trade";
  itemId: string;
  itemName: string;
  buyer: string;
  price: number;
  cost: number;
  profit: number;
  date: string;
  method: string;
  notes: string;
  proofName: string;
  proofUrl: string;
};

export type Buyer = {
  id: string;
  name: string;
  handle: string;
  totalSpent: number;
  orders: number;
  lastPurchase: string;
  status: "VIP" | "Repeat" | "New";
  notes: string;
};

export type Source = {
  id: string;
  name: string;
  type: "Trader" | "Seller" | "Friend" | "Marketplace";
  items: number;
  totalSpent: number;
  lastDeal: string;
  rating: number;
  notes: string;
};

export type BusinessSettings = {
  businessName: string;
  ownerName: string;
  currency: "PHP" | "USD" | "Robux";
  compactCards: boolean;
  followUpReminders: boolean;
};

export type WorkspaceData = {
  items: InventoryItem[];
  transactions: Transaction[];
  buyers: Buyer[];
  sources: Source[];
  settings: BusinessSettings;
};

export type AppView =
  | "dashboard"
  | "inventory"
  | "sales"
  | "buyers"
  | "sources"
  | "analytics"
  | "reports"
  | "settings";

