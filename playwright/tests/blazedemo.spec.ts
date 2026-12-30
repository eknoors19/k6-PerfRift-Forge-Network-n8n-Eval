import { test, expect } from '@playwright/test';
import { BlazeDemo } from '../pages/blazedemo.js';

test('BlazeDemo flight purchase @journey @typescript', async ({page}) => {
  const demo = new BlazeDemo(page);
  await test.step('T01 Launch URL', () => demo.launch());
  await test.step('T02 Select Paris and London', () => demo.selectCities());
  await test.step('T03 Find flights', () => demo.findFlights());
  await test.step('T04 Choose a flight', () => demo.chooseFlight());
  await test.step('T05 Enter synthetic passenger details', () => demo.enterPassenger());
  await test.step('T06 Enter dummy card details', () => demo.enterCard());
  await test.step('T07 Complete the mock purchase', async () => {
    const id = await demo.purchase();
    expect(id).not.toHaveLength(0);
    test.info().annotations.push({type:'synthetic-confirmation-id', description:id});
  });
});
