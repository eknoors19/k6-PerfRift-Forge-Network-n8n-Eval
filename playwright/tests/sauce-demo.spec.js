import { test, expect } from '@playwright/test';
import { SauceDemo } from '../pages/sauce-demo.js';

test('Sauce Demo checkout @journey @javascript', async ({page}) => {
  const demo = new SauceDemo(page);
  await test.step('T01 Launch URL', () => demo.launch());
  await test.step('T02 Login', () => demo.login());
  await test.step('T03 Add Sauce Labs Backpack', () => demo.addProduct());
  await test.step('T04 Open and verify cart', () => demo.openCart());
  await test.step('T05 Start checkout', () => demo.startCheckout());
  await test.step('T06 Submit synthetic address details', () => demo.enterDetails());
  await test.step('T07 Complete mock order', () => demo.finish());
});

test('Sauce Demo rejects an invalid login @negative @javascript', async ({page}) => {
  test.skip(process.env.PW_TARGET === 'public', 'Negative test is local only');
  const demo = new SauceDemo(page);
  await demo.launch();
  await page.locator('#user-name').fill('invalid_demo_user');
  await page.locator('#password').fill('invalid_demo_password');
  await page.locator('#login-button').click();
  await expect(page.getByRole('alert')).toHaveText('Invalid demo credentials');
  await expect(page.locator('#user-name')).toBeVisible();
});
