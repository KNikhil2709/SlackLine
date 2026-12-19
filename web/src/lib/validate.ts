import { todayIST } from "./format";

export type FormValues = {
  email: string;
  date: string;
  train1: string;
  from1: string;
  to1: string;
  train2: string;
  to2: string; // leg 2 always starts where leg 1 ends, so there is no "from2" field
};

export type FormErrors = Partial<Record<keyof FormValues, string>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TRAIN = /^\d{5}$/;
const STATION = /^[A-Z]{1,5}$/;

export function validateForm(v: FormValues, today = todayIST()): FormErrors {
  const e: FormErrors = {};
  if (!EMAIL.test(v.email.trim())) e.email = "Enter a valid email address.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v.date)) e.date = "Pick the date you travel.";
  else if (v.date < today) e.date = "That date has already passed.";

  if (!TRAIN.test(v.train1.trim())) e.train1 = "Train numbers have 5 digits, like 12951.";
  if (!STATION.test(v.from1.trim().toUpperCase())) e.from1 = "Use the station code, like MMCT.";
  if (!STATION.test(v.to1.trim().toUpperCase())) e.to1 = "Use the station code, like NDLS.";
  if (!TRAIN.test(v.train2.trim())) e.train2 = "Train numbers have 5 digits, like 12004.";
  if (!STATION.test(v.to2.trim().toUpperCase())) e.to2 = "Use the station code, like LKO.";

  if (!e.from1 && !e.to1 && v.from1.trim().toUpperCase() === v.to1.trim().toUpperCase())
    e.to1 = "Train 1 can't end where it starts.";
  if (!e.to1 && !e.to2 && v.to1.trim().toUpperCase() === v.to2.trim().toUpperCase())
    e.to2 = "Train 2 can't end where you change trains.";
  if (!e.train1 && !e.train2 && v.train1.trim() === v.train2.trim()) e.train2 = "That's the same train as Train 1.";
  return e;
}

export function toPayload(v: FormValues) {
  const up = (s: string) => s.trim().toUpperCase();
  return {
    email: v.email.trim().toLowerCase(),
    date: v.date,
    legs: [
      { trainNo: v.train1.trim(), from: up(v.from1), to: up(v.to1) },
      { trainNo: v.train2.trim(), from: up(v.to1), to: up(v.to2) },
    ],
  };
}
