import { expect } from '@playwright/test';

const isPublic = process.env.PW_TARGET === 'public';
const base = isPublic ? 'https://www.saucedemo.com' : 'http://127.0.0.1:8768/sauce';
export class SauceDemo {
  constructor(page) { this.page = page; }
  async launch() {
    expect((await this.page.goto(base + '/'))?.status()).toBe(200);
    await expect(this.page.locator('#user-name')).toBeVisible();
  }
  async login() {
    const user = isPublic ? process.env.SAUCE_USER : 'fixture_user';
    const password = isPublic ? process.env.SAUCE_PASSWORD : 'fixture_password';
    if (!user || !password) throw new Error('Set authorized public demo SAUCE_USER and SAUCE_PASSWORD in the environment');
    await this.page.locator('#user-name').fill(user);
    await this.page.locator('#password').fill(password);
    await this.page.locator('#login-button').click();
    await expect(this.page).toHaveURL(base + '/inventory.html');
    await expect(this.page.locator('#add-to-cart-sauce-labs-backpack')).toBeVisible();
  }
  async addProduct() {
    await this.page.locator('#add-to-cart-sauce-labs-backpack').click();
    await expect(this.page.locator('.shopping_cart_badge')).toHaveText('1');
  }
  async openCart() {
    await this.page.locator('.shopping_cart_link').click();
    await expect(this.page).toHaveURL(base + '/cart.html');
    await expect(this.page.locator('.inventory_item_name')).toHaveText('Sauce Labs Backpack');
  }
  async startCheckout() {
    await this.page.locator('#checkout').click();
    await expect(this.page).toHaveURL(base + '/checkout-step-one.html');
    await expect(this.page.locator('#first-name')).toBeVisible();
  }
  async enterDetails() {
    await this.page.locator('#first-name').fill('Demo');
    await this.page.locator('#last-name').fill('Passenger');
    await this.page.locator('#postal-code').fill('10001');
    await this.page.locator('#continue').click();
    await expect(this.page).toHaveURL(base + '/checkout-step-two.html');
    await expect(this.page.locator('#finish')).toBeVisible();
  }
  async finish() {
    await this.page.locator('#finish').click();
    await expect(this.page.locator('.complete-header')).toHaveText('Thank you for your order!');
  }
}
