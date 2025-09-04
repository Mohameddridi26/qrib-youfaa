import { Injectable } from '@angular/core';
import { BehaviorSubject, interval, map, Observable, tap } from 'rxjs';
import { HttpClient } from '@angular/common/http';
import { Order, KitchenStats } from '../types/order.interface';

@Injectable({
  providedIn: 'root'
})
export class KitchenService {
  private ordersSubject = new BehaviorSubject<Order[]>([]);
  private statsSubject = new BehaviorSubject<KitchenStats>({
    totalActive: 0,
    averageTime: 0,
    systemStatus: 'OFF',
    newOrders: 0,
    inProgress: 0,
    ready: 0
  });

  orders$ = this.ordersSubject.asObservable();
  stats$ = this.statsSubject.asObservable();

  constructor(private http: HttpClient) {
    this.fetchOrders();
    interval(60000).subscribe(() => {
      this.fetchOrders();
    });
  }

  public refreshOrders(): void {
    this.fetchOrders();
  }

  public fetchOrders(): void {
    this.http.get<Order[]>('/api/orders').subscribe({
      next: (orders) => {
        console.log('Orders fetched:', orders);
        this.ordersSubject.next(orders);
        this.statsSubject.next(this.calculateStats(orders));
      },
      error: (err) => {
        console.error('Failed to fetch orders:', err);
        this.ordersSubject.next([]);
        this.statsSubject.next({
          totalActive: 0,
          averageTime: 0,
          systemStatus: 'OFF',
          newOrders: 0,
          inProgress: 0,
          ready: 0
        });
        // Tentative de reconnexion après 5 secondes
        setTimeout(() => this.fetchOrders(), 5000);
      }
    });
  }

  private calculateStats(orders: Order[]): KitchenStats {
    const activeOrders = orders.filter(o => o.status !== 'SERVIE');
    const preparationTimes = activeOrders
      .map(o => {
        const prepTime = parseInt(o.preparationTime || '0', 10); // Convertir preparationTime en minutes
        return isNaN(prepTime) ? 0 : prepTime;
      })
      .filter(time => time > 0);
    const averageTime = preparationTimes.length > 0 ? Math.round(preparationTimes.reduce((a, b) => a + b, 0) / preparationTimes.length) : 0;

    return {
      totalActive: activeOrders.length,
      averageTime,
      systemStatus: activeOrders.length > 0 ? 'ON' : 'OFF',
      newOrders: orders.filter(o => o.status === 'NOUVELLE').length,
      inProgress: orders.filter(o => o.status === 'EN_COURS').length,
      ready: orders.filter(o => o.status === 'PRETE').length
    };
  }

  private normalizeStatus(status: string): string {
    return status
      .toUpperCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace('É', 'E')
      .replace('Ê', 'E');
  }

  getFilteredOrders(filter: 'TOUTES' | 'NOUVELLES' | 'EN_COURS' | 'PRETES') {
    return this.orders$.pipe(
      map(orders => {
        switch (filter) {
          case 'NOUVELLES':
            return orders.filter(o => this.normalizeStatus(o.status) === 'NOUVELLE');
          case 'EN_COURS':
            return orders.filter(o => this.normalizeStatus(o.status) === 'EN_COURS');
          case 'PRETES':
            return orders.filter(o => this.normalizeStatus(o.status) === 'PRETE');
          default:
            return orders.filter(o => this.normalizeStatus(o.status) !== 'SERVIE');
        }
      })
    );
  }

  updateOrderStatus(orderId: string, newStatus: 'NOUVELLE' | 'EN_COURS' | 'PRETE' | 'SERVIE' | 'ANNULÉE'): Observable<Order> {
    console.log(`Updating order ${orderId} to status ${newStatus}`);
    return this.http.patch<Order>(`/api/orders/${orderId}/status`, { status: newStatus }).pipe(
      tap({
        next: (updatedOrder) => {
          console.log(`Order ${orderId} updated to ${newStatus}:`, updatedOrder);
          this.fetchOrders();
        },
        error: (err) => {
          console.error(`Failed to update order ${orderId} to ${newStatus}:`, err);
        }
      })
    );
  }

  deleteOrder(orderId: string): Observable<void> {
    console.log(`Deleting order ${orderId}`);
    return this.http.delete<void>(`/api/orders/${orderId}`).pipe(
      tap({
        next: () => {
          console.log(`Order ${orderId} deleted`);
          this.fetchOrders(); // Rafraîchir les données après suppression
        },
        error: (err) => {
          console.error(`Failed to delete order ${orderId}:`, err);
        }
      })
    );
  }
}