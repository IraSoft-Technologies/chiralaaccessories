"use client";

import React, { useCallback, useEffect, useState } from "react";
import { MessageCircle } from "lucide-react";
import { formatISTDateTime } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

interface EnquiryRow {
  id: string;
  enquiryCode: string;
  customerName: string | null;
  customerPhone: string | null;
  quantity: number;
  status: string;
  createdAt: string;
  product: { name: string; productCode: string };
  convertedOrder?: { orderNumber: string } | null;
}

interface WaMsg {
  id: string;
  phoneNumber: string;
  direction: string;
  messageBody: string;
  deliveryStatus: string;
  createdAt: string;
}

export default function AdminWhatsAppPage() {
  const [enquiries, setEnquiries] = useState<EnquiryRow[]>([]);
  const [messages, setMessages] = useState<WaMsg[]>([]);

  const load = useCallback(async () => {
    const res = await fetch("/api/v1/admin/whatsapp");
    if (res.ok) {
      const json = await res.json();
      setEnquiries(json.data?.enquiries ?? []);
      setMessages(json.data?.messages ?? []);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#142B4A] flex items-center gap-2">
          <MessageCircle className="h-5 w-5 text-[#16A34A]" /> WhatsApp Enquiries &amp; Cloud API Logs
        </h2>
        <p className="text-xs text-[#5C6777]">
          Enquiries never reserve stock automatically. Convert confirmed enquiries into centralized orders via API or Orders console.
        </p>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 overflow-x-auto">
        <div className="px-4 py-3 border-b border-slate-100 font-bold text-sm text-[#142B4A]">
          Product Enquiries ({enquiries.length})
        </div>
        <table className="w-full text-xs text-left">
          <thead className="bg-[#F3F5F8] text-[#142B4A] uppercase">
            <tr>
              <th className="px-4 py-2.5">Code</th>
              <th className="px-4 py-2.5">Product</th>
              <th className="px-4 py-2.5">Qty</th>
              <th className="px-4 py-2.5">Customer</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5">Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {enquiries.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-[#5C6777]">
                  No WhatsApp enquiries logged yet.
                </td>
              </tr>
            ) : (
              enquiries.map((e) => (
                <tr key={e.id}>
                  <td className="px-4 py-2.5 font-mono font-bold text-[#142B4A]">{e.enquiryCode}</td>
                  <td className="px-4 py-2.5">{e.product.productCode} — {e.product.name}</td>
                  <td className="px-4 py-2.5 font-bold">{e.quantity}</td>
                  <td className="px-4 py-2.5">{e.customerName || "Guest"} {e.customerPhone ? `(${e.customerPhone})` : ""}</td>
                  <td className="px-4 py-2.5">
                    <Badge variant={e.status === "CONVERTED" ? "success" : "warning"}>
                      {e.convertedOrder ? `Order ${e.convertedOrder.orderNumber}` : e.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap">{formatISTDateTime(e.createdAt)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 overflow-x-auto">
        <div className="px-4 py-3 border-b border-slate-100 font-bold text-sm text-[#142B4A]">
          1:1 Cloud API Message Log ({messages.length})
        </div>
        <table className="w-full text-xs text-left">
          <thead className="bg-[#F3F5F8] text-[#142B4A] uppercase">
            <tr>
              <th className="px-4 py-2.5">Date</th>
              <th className="px-4 py-2.5">Direction</th>
              <th className="px-4 py-2.5">Phone</th>
              <th className="px-4 py-2.5">Message</th>
              <th className="px-4 py-2.5">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {messages.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-[#5C6777]">
                  No outbound or inbound Cloud API messages yet.
                </td>
              </tr>
            ) : (
              messages.map((m) => (
                <tr key={m.id}>
                  <td className="px-4 py-2.5 whitespace-nowrap">{formatISTDateTime(m.createdAt)}</td>
                  <td className="px-4 py-2.5"><Badge variant={m.direction === "OUTBOUND" ? "navy" : "success"}>{m.direction}</Badge></td>
                  <td className="px-4 py-2.5 font-mono">{m.phoneNumber}</td>
                  <td className="px-4 py-2.5 max-w-md truncate">{m.messageBody}</td>
                  <td className="px-4 py-2.5">{m.deliveryStatus}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
