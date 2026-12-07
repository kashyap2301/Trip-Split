export type Timestamp = string | Date;

export type Member = {
  id: string;
  joinedAt: Timestamp;
  leftAt: Timestamp | null;
};

export type ExpenseShare = {
  memberId: string;
  sharePaise: number;
};

export type Expense = {
  paidBy: string;
  amountPaise: number;
  shares: ExpenseShare[];
};

export type SettlementPaid = {
  from: string;
  to: string;
  amountPaise: number;
};

export type Payment = {
  from: string;
  to: string;
  amountPaise: number;
};
