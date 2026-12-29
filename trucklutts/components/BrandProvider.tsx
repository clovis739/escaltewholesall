"use client";

/**
 * @file Provides the brand provider interface used for brand provider. Parent pages pass in the
 * information to display; this file groups the related presentation and interaction code.
 */

import { createContext, useContext, type ReactNode } from "react";

/**
 * Brand name + green part of the logo, from Admin → Site settings → Business profile (set in the
 * root layout).
 */
type Brand = { name: string; accent: string };
const BrandContext = createContext<Brand>({ name: "Escalate Wholesale", accent: "Wholesale" });

/**
 * Builds the brand provider part of the brand provider interface. The caller supplies its current
 * data and options; this function returns the content and controls displayed for that section.
 */
export function BrandProvider({ brand, children }: { brand: Brand; children: ReactNode }) {
  return <BrandContext.Provider value={brand}>{children}</BrandContext.Provider>;
}

/**
 * Provides the shared brand state or behavior to an interface component. Components call this
 * helper to reuse the same interaction rules.
 */
export const useBrand = () => useContext(BrandContext);
