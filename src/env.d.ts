/// <reference types="astro/client" />

declare namespace App {
  interface Locals {
    authUser?: string;
    runtime?: {
      env?: {
        DB?: any;
        ADMIN_USERNAME?: string;
        ADMIN_PASSWORD?: string;
        AUTH_SECRET?: string;
      };
    };
  }
}
