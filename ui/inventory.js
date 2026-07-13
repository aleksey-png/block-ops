export class Inventory {
  constructor() {
    this.items = [];
    this.maxSize = 20;
  }

  addItem(item) {
    if (this.items.length >= this.maxSize) return false;
    this.items.push(item);
    return true;
  }

  removeItem(index) {
    if (index < 0 || index >= this.items.length) return null;
    return this.items.splice(index, 1)[0];
  }

  getItems() {
    return this.items;
  }

  clear() {
    this.items = [];
  }

  serialize() {
    return { items: this.items.map(i => ({ type: i.type, count: i.count || 1 })) };
  }

  deserialize(data) {
    if (!data || !data.items) return;
    this.items = data.items;
  }
}
