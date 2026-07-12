export type UserRole = "Fleet Manager" | "Driver" | "Safety Officer" | "Financial Analyst";

export interface User {
  userId: string;
  email: string;
  role: UserRole;
  createdAt?: string;
}

export type VehicleStatus = "Available" | "On Trip" | "In Shop" | "Retired";

export interface Vehicle {
  registrationNumber: string; // Used as the document ID
  vehicleName: string;
  type: string;
  maxLoadCapacity: number;
  odometer: number;
  acquisitionCost: number;
  status: VehicleStatus;
  createdAt?: string;
}

export type DriverStatus = "Available" | "On Trip" | "Off Duty" | "Suspended";

export interface Driver {
  driverId: string;
  name: string;
  licenseNumber: string;
  licenseCategory: string;
  licenseExpiryDate: string;
  contactNumber: string;
  safetyScore: number;
  status: DriverStatus;
  createdAt?: string;
}

export type TripStatus = "Draft" | "Dispatched" | "Completed" | "Cancelled";

export interface Trip {
  tripId: string;
  source: string;
  destination: string;
  vehicleId: string; // stores registrationNumber
  vehicleName: string;
  driverId: string;
  driverName: string;
  cargoWeight: number;
  plannedDistance: number;
  revenue?: number;
  status: TripStatus;
  createdAt?: string;
  updatedAt?: string;
}

export type MaintenanceStatus = "Active" | "Closed";

export interface MaintenanceLog {
  logId: string;
  vehicleId: string; // registrationNumber
  description: string;
  cost: number;
  startDate: string;
  endDate?: string;
  status: MaintenanceStatus;
  createdAt?: string;
}

export interface FuelLog {
  logId: string;
  vehicleId: string; // registrationNumber
  liters: number;
  cost: number;
  date: string;
  odometerAtFill?: number;
  createdAt?: string;
}

export interface Expense {
  logId: string;
  vehicleId: string; // registrationNumber
  type: "toll" | "misc";
  description: string;
  amount: number;
  date: string;
  createdAt?: string;
}
