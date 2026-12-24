/// <reference types="astro/client" />
declare namespace App {
  interface Locals {
    /** The visitor's currency, or null when it's the dollar or unknown. */
    currency: import("./lib/currency").Currency | null;
  }
}
