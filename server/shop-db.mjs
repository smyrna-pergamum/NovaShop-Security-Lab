// SQLite schema and synthetic seed data for the vulnerable NovaShop target.
// Everything here is fictional training data.
import {DatabaseSync} from 'node:sqlite';
import {mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {token} from './common.mjs';

const SCHEMA = `
  DROP TABLE IF EXISTS users;
  DROP TABLE IF EXISTS products;
  DROP TABLE IF EXISTS reviews;
  DROP TABLE IF EXISTS master_secrets;
  CREATE TABLE users(id INTEGER PRIMARY KEY, email TEXT, password TEXT, role TEXT);
  CREATE TABLE products(id INTEGER PRIMARY KEY, name TEXT, price REAL, category TEXT);
  CREATE TABLE reviews(id INTEGER PRIMARY KEY, product_id INTEGER, content TEXT, created_at TEXT);
  CREATE TABLE master_secrets(id INTEGER PRIMARY KEY, secret TEXT);
`;

const PRODUCTS = [
  [1, 'Studio wireless headphones', 39, 'tech'],
  [2, 'Everyday canvas backpack', 24, 'travel'],
  [3, 'Sunday ceramic mug', 12, 'home'],
  [4, 'Focus desk lamp', 29, 'home'],
  [5, 'Weekend sneakers', 45, 'style'],
  [6, 'Everyday analog watch', 32, 'style'],
  [7, 'Pocket camera', 69, 'tech'],
];

const CUSTOMERS = ['ayla@example.test', 'deniz@example.test', 'mert@example.test'];

export function openShopDb(dataDir) {
  mkdirSync(dataDir, {recursive: true});
  return new DatabaseSync(join(dataDir, 'shop.sqlite'));
}

/** Drops and recreates every table. Runs in milliseconds (spec: Reset Lab). */
export function seed(db, masterFlag) {
  db.exec(SCHEMA);
  const addUser = db.prepare('INSERT INTO users(email, password, role) VALUES(?, ?, ?)');
  addUser.run('admin@novashop.lab', token(), 'admin');
  CUSTOMERS.forEach(email => addUser.run(email, token(), 'customer'));
  const addProduct = db.prepare('INSERT INTO products VALUES(?, ?, ?, ?)');
  PRODUCTS.forEach(row => addProduct.run(...row));
  db.prepare('INSERT INTO reviews(product_id, content, created_at) VALUES(?, ?, ?)')
    .run(1, 'Great sound for the price. Delivery was quick.', new Date().toISOString());
  db.prepare('INSERT INTO master_secrets(secret) VALUES(?)').run(masterFlag);
}
