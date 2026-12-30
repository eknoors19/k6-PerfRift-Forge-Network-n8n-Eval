import { expect, type Page } from '@playwright/test';

const base = process.env.PW_TARGET === 'public' ? 'https://blazedemo.com' : 'http://127.0.0.1:8768/blaze';
export class BlazeDemo {
  constructor(private page: Page) {}
  async launch() {
    const response = await this.page.goto(base + '/');
    expect(response?.status()).toBe(200);
    await expect(this.page.locator('select[name=fromPort]')).toBeVisible();
  }
  async selectCities() {
    await this.page.locator('select[name=fromPort]').selectOption({label:'Paris'});
    await this.page.locator('select[name=toPort]').selectOption({label:'London'});
    await expect(this.page.locator('select[name=fromPort]')).toHaveValue('Paris');
    await expect(this.page.locator('select[name=toPort]')).toHaveValue('London');
  }
  async findFlights() {
    await this.page.getByRole('button', {name:'Find Flights'}).click();
    await expect(this.page).toHaveURL(base + '/reserve.php');
    await expect(this.page.locator('h3')).toContainText(/Paris.*London/i);
    await expect(this.page.getByRole('button', {name:'Choose This Flight'}).first()).toBeVisible();
  }
  async chooseFlight() {
    // Deterministic first available flight, instead of random selection.
    const flight = this.page.locator('input[name=flight]').first();
    const number = await flight.getAttribute('value');
    expect(number).toBeTruthy();
    await this.page.getByRole('button', {name:'Choose This Flight'}).first().click();
    await expect(this.page).toHaveURL(base + '/purchase.php');
    await expect(this.page.locator('#inputName')).toBeVisible();
  }
  async enterPassenger() {
    for (const [field,value] of Object.entries({
      inputName:'Demo Passenger', address:'123 Main Street', city:'New York', state:'New York', zipCode:'10001'
    })) {
      await this.page.locator('#'+field).fill(value);
      await expect(this.page.locator('#'+field)).toHaveValue(value);
    }
  }
  async enterCard() {
    await this.page.locator('#cardType').selectOption('visa');
    // Synthetic test number only for authorized mock site; never use a real card.
    for (const [field,value] of Object.entries({
      creditCardNumber:'4111111111111111', creditCardMonth:'12', creditCardYear:'2030', nameOnCard:'Demo Passenger'
    })) await this.page.locator('#'+field).fill(value);
    await expect(this.page.locator('#cardType')).toHaveValue('visa');
  }
  async purchase() {
    await this.page.getByRole('button', {name:'Purchase Flight'}).click();
    await expect(this.page).toHaveURL(base + '/confirmation.php');
    await expect(this.page.locator('h1')).toContainText(/Thank you for your purchase today/i);
    const id = this.page.getByRole('row').filter({has:this.page.getByRole('cell',{name:'Id',exact:true})}).getByRole('cell').nth(1);
    await expect(id).toHaveText(/\S+/);
    return (await id.innerText()).trim();
  }
}
