import type { Point, User, Vehicle } from "@/lib/types";
import { ll, milesBetween } from "@/lib/geo";

/* Fictional sample data for landing previews. Never touches the store. */
export const DRIVER: User = { id: "demo-d", familyId: "demo-f", role: "parent", firstName: "Priya", lastName: "Patel", driverName: "Mrs. Patel", avatarHue: 67 };
export const CAR: Vehicle = { id: "demo-v", familyId: "demo-f", make: "Honda", model: "Odyssey", color: "Pearl White", plate: "KAI 137", seats: 7 };
export const THEO = { firstName: "Theo", lastName: "Alvarez", avatarHue: 20 };
export const NEIGHBORS = [
  { firstName: "Priya", lastName: "Patel", avatarHue: 67 },
  { firstName: "David", lastName: "Chen", avatarHue: 214 },
  { firstName: "Ngozi", lastName: "Okafor", avatarHue: 140 },
  { firstName: "Sofia", lastName: "Lindqvist", avatarHue: 300 },
];

export const YOU: Point = ll(42.1925, -87.9305);
export interface SampleCircle { id: string; name: string; hood: string; point: Point; members: number; capacity: number; mi: number; overlap: number; days: string }
const base: Omit<SampleCircle, "mi" | "overlap">[] = [
  { id: "hh", name: "Lincolnshire FBLA", hood: "Lincolnshire", point: ll(42.194, -87.928), members: 3, capacity: 7, days: "Tue · Thu" },
  { id: "lh", name: "Buffalo Grove FBLA", hood: "Buffalo Grove", point: ll(42.177, -87.95), members: 2, capacity: 6, days: "Tue · Thu" },
  { id: "om", name: "Long Grove FBLA", hood: "Long Grove", point: ll(42.185, -87.965), members: 2, capacity: 8, days: "Tue · Thu" },
];
export const CIRCLES: SampleCircle[] = base.map((c) => {
  const mi = milesBetween(YOU, c.point);
  return { ...c, mi, overlap: Math.round(Math.max(0.2, 1 - mi / 4) * 100) / 100 };
});
