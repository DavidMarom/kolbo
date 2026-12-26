"use client";

import { useEffect } from "react";
import { finishCheckoutAction } from "./actions";

/** A page can't change cookies while it renders, so the browser asks for it right after. */
export function FinishCheckout() {
  useEffect(() => {
    void finishCheckoutAction();
  }, []);
  return null;
}
