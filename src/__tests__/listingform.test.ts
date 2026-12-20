import { describe, it, expect } from 'vitest';
import { validateForm, emptyForm } from '@/components/ListingForm';
const ok = { ...emptyForm, titleEn: 'Flat', descEn: 'A flat', price: '1000000', area: '100', rooms: '2', bathrooms: '1', city: 'Cairo', address: '1 Street' };
describe('listing form limits mirror the backend schema', () => {
  it('accepts a valid form', () => expect(validateForm(ok)).toEqual({}));
  it.each([
    ['title 141 chars', { titleEn: 'a'.repeat(141) }, 'title'],
    ['description 4001 chars', { descEn: 'a'.repeat(4001) }, 'description'],
    ['price over 1e12', { price: '1000000000001' }, 'price'],
    ['area over 1e7', { area: '10000001' }, 'area'],
    ['rooms over 100', { rooms: '101' }, 'rooms'],
    ['floor below -5', { floor: '-6' }, 'floor'],
    ['floor above 200', { floor: '201' }, 'floor'],
    ['address 256 chars', { address: 'a'.repeat(256) }, 'address'],
    ['district 81 chars', { district: 'a'.repeat(81) }, 'district'],
    ['lat out of range', { lat: '91' }, 'lat'],
    ['price 1.2.3', { price: '1.2.3' }, 'price'],
  ])('rejects %s', (_n, patch, key) => expect(validateForm({ ...ok, ...patch })[key]).toBeTruthy());
  it('accepts the boundary values', () => expect(validateForm({ ...ok, titleEn: 'a'.repeat(140), district: 'a'.repeat(80), price: '1000000000000', area: '10000000', rooms: '100', floor: '-5', lat: '90', lng: '-180' })).toEqual({}));
});
