'use client';

import { useState } from 'react';
import { Download } from 'lucide-react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import { formatCurrency } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

const COLORS = ['#ea580c', '#16a34a', '#2563eb', '#9333ea', '#f59e0b', '#e11d48'];

export function ReportsClient({
  periodSummary,
  categorySales = [],
  paymentBreakdown = [],
  bestSellers = [],
  cancellations = [],
}) {
  const [period, setPeriod] = useState('monthly');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs value={period} onValueChange={setPeriod}>
          <TabsList>
            <TabsTrigger value="daily">Daily</TabsTrigger>
            <TabsTrigger value="weekly">Weekly</TabsTrigger>
            <TabsTrigger value="monthly">Monthly</TabsTrigger>
            <TabsTrigger value="yearly">Yearly</TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm" className="gap-1.5">
            <a href="/api/admin/reports/export?type=orders">
              <Download className="h-4 w-4" /> Orders CSV
            </a>
          </Button>
          <Button asChild variant="outline" size="sm" className="gap-1.5">
            <a href="/api/admin/reports/export?type=payments">
              <Download className="h-4 w-4" /> Payments CSV
            </a>
          </Button>
          <Button asChild variant="outline" size="sm" className="gap-1.5">
            <a href="/api/admin/reports/export?type=customers">
              <Download className="h-4 w-4" /> Customers CSV
            </a>
          </Button>
        </div>
      </div>

      {/* Period KPI Cards */}
      <Tabs value={period}>
        {Object.entries(periodSummary).map(([key, stats]) => (
          <TabsContent key={key} value={key} className="mt-0">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-muted-foreground">Gross Revenue</CardTitle>
                </CardHeader>
                <CardContent className="text-2xl font-bold">
                  {formatCurrency(stats.revenue)}
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-muted-foreground">Orders</CardTitle>
                </CardHeader>
                <CardContent className="text-2xl font-bold">{stats.orders}</CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-muted-foreground">Avg Order Value</CardTitle>
                </CardHeader>
                <CardContent className="text-2xl font-bold">
                  {formatCurrency(stats.avgOrderValue)}
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-muted-foreground">Cancelled / Rejected</CardTitle>
                </CardHeader>
                <CardContent className="text-2xl font-bold text-rose-600">
                  {stats.cancelled}
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        ))}
      </Tabs>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Category-wise Sales</CardTitle>
            <CardDescription>Revenue distribution by menu category</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {categorySales.length === 0 ? (
              <p className="flex h-full items-center justify-center text-sm text-muted-foreground">
                No category sales data yet.
              </p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categorySales}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(val) => formatCurrency(val)} />
                  <Bar dataKey="revenue" fill="#ea580c" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Payment Method Breakdown</CardTitle>
            <CardDescription>Order volume across UPI, Cards, and COD</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {paymentBreakdown.length === 0 ? (
              <p className="flex h-full items-center justify-center text-sm text-muted-foreground">
                No payment data yet.
              </p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={paymentBreakdown}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={90}
                    label={({ name, value }) => `${name}: ${value}`}
                  >
                    {paymentBreakdown.map((entry, index) => (
                      <Cell key={entry.name} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Best-Selling Dishes</CardTitle>
          </CardHeader>
          <CardContent>
            {bestSellers.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">No dish sales yet.</p>
            ) : (
              <div className="space-y-2 text-sm">
                {bestSellers.map((item) => (
                  <div key={item.name} className="flex items-center justify-between border-b pb-2">
                    <div>
                      <p className="font-medium">{item.name}</p>
                      <p className="text-xs text-muted-foreground">{item.quantity} units sold</p>
                    </div>
                    <span className="font-semibold">{formatCurrency(item.revenue)}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent Cancellations & Rejections</CardTitle>
          </CardHeader>
          <CardContent>
            {cancellations.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No cancelled or rejected orders.
              </p>
            ) : (
              <div className="space-y-2 text-sm">
                {cancellations.map((o) => (
                  <div key={o.id} className="flex items-center justify-between border-b pb-2">
                    <div>
                      <p className="font-semibold">{o.order_number}</p>
                      <p className="text-xs text-muted-foreground">
                        {o.cancellation_reason || o.rejection_reason || o.status}
                      </p>
                    </div>
                    <span className="font-medium text-rose-600">
                      {formatCurrency(o.total_amount)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
