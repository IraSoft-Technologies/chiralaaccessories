"use client";

import React, { useCallback, useEffect, useState } from "react";
import { formatINR, formatISTDateTime } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { useAppContext } from "@/components/providers/app-providers";

interface PaymentRow {
  id: string;
  provider: string;
  method: string;
  status: string;
  amount: string | number;
  manualReferenceUtr: string | null;
  providerPaymentId: string | null;
  createdAt: string;
  order: { orderNumber: string; orderStatus: string };
  customer: { fullName: string; mobileNumber: string };
}

export default function AdminPaymentsPage() {
  const { notify } = useAppContext();
  const [payments, setPayments] = useState<PaymentRow[]>([]);

  const load = useCallback(async () => {
    const res = await fetch("/api/v1/admin/payments");
    if (res.ok) setPayments((await res.json()).data?.payments ?? []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const verify = async (paymentId: string, approved: boolean) => {
    const res = await fetch("/api/v1/admin/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        paymentId,
        approved,
        note: approved ? "UTR confirmed in bank statement" : "UTR not matched",
      }),
    });
    if (res.ok) {
      notify(approved ? "Payment verified & order confirmed!" : "Payment rejected", approved ? "success" : "info");
      load();
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#142B4A]">
          Payments &amp; Manual UPI Verification
        </h2>
        <p className="text-xs text-[#5C6777]">
          Separate payment ledger supporting Razorpay, UPI, Manual UPI verification &amp; COD.
        </p>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-[#F3F5F8] text-[#142B4A] uppercase tracking-wider">
            <tr>
              <th className="px-4 py-3 font-bold">Date</th>
              <th className="px-4 py-3 font-bold">Order #</th>
              <th className="px-4 py-3 font-bold">Customer</th>
              <th className="px-4 py-3 font-bold">Method / Ref</th>
              <th className="px-4 py-3 font-bold">Amount</th>
              <th className="px-4 py-3 font-bold">Status</th>
              <th className="px-4 py-3 font-bold text-right">Verify</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {payments.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-[#5C6777]">
                  No payment records yet.
                </td>
              </tr>
            ) : (
              payments.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 whitespace-nowrap">{formatISTDateTime(p.createdAt)}</td>
                  <td className="px-4 py-3 font-mono font-bold text-[#142B4A]">{p.order.orderNumber}</td>
                  <td className="px-4 py-3">{p.customer.fullName}</td>
                  <td className="px-4 py-3">
                    {p.method}
                    {(p.manualReferenceUtr || p.providerPaymentId) && (
                      <p className="font-mono text-[10px] text-[#5C6777]">
                        {p.manualReferenceUtr || p.providerPaymentId}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3 font-extrabold text-[#142B4A]">{formatINR(p.amount)}</td>
                  <td className="px-4 py-3">
                    <Badge variant={p.status === "PAID" ? "success" : p.status === "AWAITING_VERIFICATION" ? "warning" : "muted"}>
                      {p.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                    {p.status === "AWAITING_VERIFICATION" && (
                      <>
                        <button type="button" onClick={() => verify(p.id, true)} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer">
                          Approve
                        </button>
                        <button type="button" onClick={() => verify(p.id, false)} className="px-2.5 py-1 rounded-lg bg-red-100 text-red-700 font-bold cursor-pointer">
                          Reject
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
