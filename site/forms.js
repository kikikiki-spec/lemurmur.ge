(function (root) {
  'use strict';
  const types = {
    apartment: { subject: '[Apartment Pre-booking]', title: 'prebook', fields: ['category', 'arrival', 'departure', 'period', 'guests'] },
    appointment: { subject: '[Service Appointment]', title: 'appointment', fields: ['business', 'service', 'date', 'time'] },
    commercial: { subject: '[Commercial Leasing]', title: 'leasingAction', fields: ['company', 'industry', 'space', 'timing'] },
    corporate: { subject: '[Corporate Partnership]', title: 'corporateAction', fields: ['company', 'requirements', 'guests', 'timing'] },
    conference: { subject: '[Conference Enquiry]', title: 'meetingsAction', fields: ['event', 'company', 'date', 'time', 'attendees', 'equipment', 'accommodation'] },
    general: { subject: '[General Enquiry]', title: 'general', fields: [] }
  };
  const requiredByType = { apartment: [], appointment: ['business', 'service', 'date'], commercial: ['company', 'industry', 'timing'], corporate: ['company', 'requirements', 'timing'], conference: ['event', 'date', 'attendees'], general: [] };
  const limits = { name: 120, email: 254, phone: 40, message: 1500, company: 160, industry: 160, space: 300, timing: 300, requirements: 800, event: 160, equipment: 800, accommodation: 300, business: 100, service: 300, period: 300, category: 80, arrival: 10, departure: 10, date: 10, time: 5, guests: 6, attendees: 6 };
  function localDate(date = new Date()) { return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-'); }
  function isDate(value) { return /^\d{4}-\d{2}-\d{2}$/.test(value || '') && !Number.isNaN(new Date(value + 'T12:00:00').getTime()) && localDate(new Date(value + 'T12:00:00')) === value; }
  function validate(data, today = localDate()) {
    const error = (field, key) => ({ field, key });
    if (!data || !Object.hasOwn(types, data.type)) return error('type', 'requiredError');
    if (!['en', 'ka', 'ru'].includes(data.locale)) return error('locale', 'requiredError');
    for (const field of ['name', 'email', ...requiredByType[data.type]]) if (!String(data[field] || '').trim()) return error(field, 'requiredError');
    if (!/^[^\s@\x00-\x1f]+@[^\s@\x00-\x1f]+\.[^\s@\x00-\x1f]+$/.test(String(data.email || '').trim())) return error('email', 'emailError');
    for (const [field, max] of Object.entries(limits)) {
      if (data[field] != null && (typeof data[field] !== 'string' || data[field].length > max)) return error(field, 'lengthError');
      if (data[field] && /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(data[field])) return error(field, 'requiredError');
    }
    if (data.type === 'apartment') {
      if (!data.arrival && !data.departure && !String(data.period || '').trim()) return error('arrival', 'datesError');
      if (data.arrival || data.departure) {
        if (!isDate(data.arrival) || data.arrival < today) return error('arrival', 'dateError');
        if (!isDate(data.departure)) return error('departure', 'dateError');
        if (data.departure <= data.arrival) return error('departure', 'departureError');
      }
    }
    if (data.date && (!isDate(data.date) || data.date < today)) return error('date', 'dateError');
    if (data.time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(data.time)) return error('time', 'requiredError');
    for (const field of ['guests', 'attendees']) if (data[field] && (!/^\d+$/.test(data[field]) || Number(data[field]) < 1)) return error(field, 'integerError');
    if (data.consent !== true) return error('consent', 'consentError');
    return null;
  }
  function normalize(input) {
    const data = { type: String(input.type || ''), locale: String(input.locale || ''), consent: input.consent === true };
    if (!Object.hasOwn(types, data.type)) return data;
    for (const field of ['name', 'email', 'phone', ...types[data.type].fields, 'message']) if (input[field] !== undefined) data[field] = typeof input[field] === 'string' ? input[field].trim() : input[field];
    return data;
  }
  function emailBody(input) {
    const data = normalize(input);
    return [types[data.type].subject + ' LE MURMURE', '', ...Object.entries(data).filter(([key]) => key !== 'consent').map(([key, value]) => key + ': ' + value), '', 'Request only. Not a confirmed reservation or appointment. No payment taken.'].join('\r\n');
  }
  const api = { types, requiredByType, limits, validate, normalize, emailBody, localDate, isDate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.LeMurmureForms = api;
})(typeof window !== 'undefined' ? window : globalThis);
