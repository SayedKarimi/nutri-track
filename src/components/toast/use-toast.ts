"use client";

import { useContext } from "react";
import { ToastContext } from "./toast";

export type ToastInput = {
  title: string;
  message: string;
};

export type ToastApi = {
  show: (input: ToastInput) => void;
};

export function useToast(): ToastApi {
  // Cast ensures TS knows ToastContext provides { show() }
  return useContext(ToastContext) as ToastApi;
}