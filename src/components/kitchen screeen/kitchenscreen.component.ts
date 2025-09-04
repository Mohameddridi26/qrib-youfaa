import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FilterTabsComponent, FilterType } from '../filter-tabs/filter-tabs.component';
import { HeaderComponent } from '../header/header.component';
import { OrderCardComponent } from '../order-card/order-card.component';
import { KitchenService } from '../../services/kitchen.service';
import { Order, KitchenStats } from '../../types/order.interface';

@Component({
  selector: 'app-kitchen-screen',
  standalone: true,
  imports: [CommonModule, FilterTabsComponent, HeaderComponent, OrderCardComponent],
  templateUrl: './kitchen-screen.component.html',
  styleUrls: ['./kitchen-screen.component.css']
})
export class KitchenScreenComponent implements OnInit {
  activeFilter: FilterType = 'TOUTES';
  orders: Order[] = [];
  stats: KitchenStats | null = null;

  constructor(private kitchenService: KitchenService) {}

  ngOnInit() {
    // S'abonner aux mises à jour des commandes
    this.kitchenService.orders$.subscribe(orders => {
      this.orders = orders;
      this.filterOrders(this.activeFilter);
    });

    // S'abonner aux mises à jour des statistiques
    this.kitchenService.stats$.subscribe(stats => {
      this.stats = stats;
    });
  }

  onFilterChange(filter: FilterType) {
    this.activeFilter = filter;
    this.filterOrders(filter);
  }

  filterOrders(filter: FilterType) {
    this.kitchenService.getFilteredOrders(filter).subscribe(filteredOrders => {
      this.orders = filteredOrders;
    });
  }

  onStatusChange(order: Order) {
    if (order.status === 'ANNULÉE') {
      this.deleteOrder(order.id);
    } else {
      this.updateOrderStatus(order.id, order.status);
    }
  }

  updateOrderStatus(orderId: string, newStatus: Order['status']) {
    this.kitchenService.updateOrderStatus(orderId, newStatus).subscribe({
      next: () => {
        console.log(`Statut mis à jour pour ${orderId} à ${newStatus}`);
        // Rafraîchir les stats après mise à jour
        this.kitchenService.fetchOrders();
      },
      error: err => console.error(`Erreur mise à jour statut : ${err}`)
    });
  }

  deleteOrder(orderId: string) {
    this.kitchenService.deleteOrder(orderId).subscribe({
      next: () => {
        console.log(`Commande ${orderId} supprimée`);
        // Rafraîchir les stats après suppression
        this.kitchenService.fetchOrders();
      },
      error: err => console.error(`Erreur suppression : ${err}`)
    });
  }
}