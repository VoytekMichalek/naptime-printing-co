export type Person = {
  id: string;
  name: string;
  email: string;
  role: "admin" | "member";
  state: string;
};
export type ProductImage = {
  id: string;
  url: string;
  alt: string;
  sortOrder: number;
};
export type Product = {
  id: string;
  name: string;
  slug: string;
  category: string;
  description: string;
  personalisation: string;
  turnaround: string;
  priceMode: "fixed" | "from" | "quote";
  priceCents: number | null;
  availability: "Made to order" | "Available" | "Temporarily unavailable";
  status: "draft" | "published" | "archived";
  sortOrder: number;
  version: number;
  images: ProductImage[];
  updatedAt: string;
};
export type Customer = {
  _count?: { orders: number };
  id: string;
  name: string;
  email: string | null;
  socialContact: string;
  phone: string;
  notes: string;
  version: number;
};
export type Enquiry = {
  id: string;
  reference: string;
  name: string;
  email: string;
  socialContact: string;
  productId: string | null;
  product: { name: string } | null;
  quantity: number;
  message: string;
  preferredDate: string | null;
  fulfilment: "pickup" | "postage";
  status: string;
  readAt: string | null;
  notes: string;
  createdAt: string;
  version: number;
  order: { id: string; reference: string } | null;
};
export type OrderItem = {
  product?: { name: string } | null;
  id: string;
  productId: string | null;
  description: string;
  personalisation: string;
  quantity: number;
  unitPriceCents: number;
  requiresVinyl: boolean;
  printed: boolean;
  printedQuantity: number;
  partialPercent: number;
};
export type Asset = {
  id: string;
  originalName: string;
  contentType: string;
  size: number;
  category: string;
  groupId: string;
  version: number;
  createdAt: string;
  orderItemId: string | null;
  alt: string;
  sortOrder: number;
};
export type Payment = {
  id: string;
  kind: string;
  amountCents: number;
  date: string;
  note: string;
  reversesId: string | null;
  createdAt: string;
};
export type Activity = {
  id: string;
  actorId: string;
  actorName?: string;
  action: string;
  detail: string;
  createdAt: string;
};
export type PrintWork = {
  minutes: number;
  remainingUnits: number;
  unknownUnits: number;
};
export type Order = {
  printWork: PrintWork;
  id: string;
  reference: string;
  customerId: string;
  customer: Customer;
  source: string;
  conversationUrl: string;
  dueDate: string | null;
  notes: string;
  items: OrderItem[];
  stage: string;
  postageCents: number;
  postageExpense: { totalCents: number; paidOn: string } | null;
  fulfilment: "pickup" | "postage";
  address: string;
  tracking: string;
  fulfilmentDate: string | null;
  version: number;
  approvedAssetId: string | null;
  additionalApprovedAssetIds: string[];
  vinylCut: boolean;
  approvedAt: string | null;
  approvalNote: string;
  payments: Payment[];
  assets: Asset[];
  activities: Activity[];
  createdAt: string;
  updatedAt: string;
  totalCents: number;
  paidCents: number;
  balanceCents: number;
  paymentStatus: string;
};

export type OrderSummary = Pick<
  Order,
  | "printWork"
  | "id"
  | "version"
  | "reference"
  | "createdAt"
  | "source"
  | "dueDate"
  | "stage"
  | "vinylCut"
  | "fulfilment"
  | "fulfilmentDate"
  | "totalCents"
  | "balanceCents"
  | "paymentStatus"
> & {
  customer: Pick<Customer, "name">;
  items: Pick<OrderItem, "description" | "quantity">[];
  boardPosition: number | null;
  printedCount: number;
  partialPrints: number;
  needsVinyl: boolean;
  photoCount: number;
  noteCount: number;
  thumbnailId: string | null;
};

export type CustomerProfile = Customer & {
  orders: (Pick<
    OrderSummary,
    | "id"
    | "reference"
    | "stage"
    | "needsVinyl"
    | "vinylCut"
    | "fulfilment"
    | "dueDate"
    | "createdAt"
    | "items"
    | "totalCents"
    | "balanceCents"
    | "paymentStatus"
  > & { paidCents: number })[];
  recent: (Activity & { orderId: string; reference: string })[];
};

export type LibraryProduct = {
  id: string;
  name: string;
  defaultPriceCents: number | null;
  printMinutes: number | null;
  requiresVinyl: boolean;
  version: number;
  coverId: string | null;
  orderCount: number;
  made: number;
};
export type LibraryPhoto = {
  id: string;
  originalName: string;
  createdAt: string;
  kind: "Product" | "Printed";
  orderId?: string;
  reference?: string;
  shared?: boolean;
};
export type ProductHistory = LibraryProduct & {
  photos: LibraryPhoto[];
  orders: {
    id: string;
    reference: string;
    customer: string;
    createdAt: string;
    stage: string;
    balanceCents: number;
    needsVinyl: boolean;
    vinylCut: boolean;
    fulfilment: string;
    items: Pick<
      OrderItem,
      | "description"
      | "quantity"
      | "personalisation"
      | "printed"
      | "printedQuantity"
    >[];
  }[];
};

export function approvedIds(
  order: Pick<Order, "approvedAssetId" | "additionalApprovedAssetIds">,
) {
  return order.approvedAssetId
    ? [order.approvedAssetId, ...order.additionalApprovedAssetIds]
    : [];
}
