import type { DeviceCategory, LocalizedText } from './domain';

export type EstimateItemType = 'part' | 'labor' | 'other';
export type EstimateApprovalStatus = 'pending' | 'approved' | 'rejected' | 'revised';
export type TicketPriority = 'low' | 'normal' | 'high' | 'urgent';

export interface ConfigurableServiceStatus {
  id: string;
  code: string;
  label: LocalizedText;
  colorToken: 'blue' | 'cyan' | 'amber' | 'green' | 'red';
  sortOrder: number;
  isTerminal: boolean;
  isSystem: boolean;
}

export interface ServiceTechnician {
  id: string;
  fullName: string;
  email: string;
  phone?: string;
  specialization: string;
  activeTicketsCount?: number;
}

export interface ServiceDiagnosisRecord {
  id: string;
  technicianId: string;
  technicianName: string;
  findings: string;
  internalNotes?: string;
  recommendedAction?: string;
  repairImages: string[];
  updatedAt: string;
}

export interface ServiceEstimateItem {
  id: string;
  itemType: EstimateItemType;
  description: string;
  quantity: number;
  unitPrice: number;
  taxRate: number;
  lineTotal: number;
}

export interface ServiceEstimate {
  id: string;
  estimateNumber: string;
  partsTotal: number;
  laborTotal: number;
  otherCharges: number;
  taxAmount: number;
  discountAmount: number;
  finalAmount: number;
  approvalStatus: EstimateApprovalStatus;
  approvedAt?: string;
  approvedByCustomerName?: string;
  notes?: string;
  items: ServiceEstimateItem[];
  createdAt: string;
}

export interface ServicePartUsage {
  id: string;
  productId: string;
  sku: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  addedByName: string;
  createdAt: string;
}

export interface WarrantyClaim {
  id: string;
  claimNumber: string;
  reportedIssue: string;
  resolutionNotes?: string;
  status: 'open' | 'in_review' | 'approved' | 'rejected' | 'resolved';
  createdAt: string;
}

export interface ServiceWarranty {
  id: string;
  warrantyNumber: string;
  warrantyDays: number;
  startDate: string;
  expiryDate: string;
  terms: string;
  claims: WarrantyClaim[];
}

export interface ServiceHistoryRecord {
  id: string;
  fromStatusCode?: string;
  toStatusCode: string;
  toStatusLabel: LocalizedText;
  changedByName: string;
  customerVisible: boolean;
  note?: string;
  timestamp: string;
}

export interface ServiceTicketDetail {
  id: string;
  ticketNumber: string;
  trackingToken: string;
  customerId?: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  device: {
    id: string;
    category: DeviceCategory;
    brand: string;
    model: string;
    serialNumber?: string;
    accessoriesReceived?: string;
    physicalCondition?: string;
    deviceImages: string[];
  };
  priority: TicketPriority;
  reportedIssue: string;
  customerNotes?: string;
  expectedDeliveryDate?: string;
  statusCode: string;
  assignedTechnicianId?: string;
  assignedTechnicianName?: string;
  diagnosis?: ServiceDiagnosisRecord;
  estimate?: ServiceEstimate;
  partsUsed: ServicePartUsage[];
  warranty?: ServiceWarranty;
  history: ServiceHistoryRecord[];
  createdAt: string;
  updatedAt: string;
  deliveredAt?: string;
}
