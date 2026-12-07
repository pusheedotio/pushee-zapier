'use strict';

const apiUrl = (path) => `https://pushee.io/api/v1${path}`;

// Zapier list fields can arrive as an array or as one comma-separated string.
const toList = (value) => {
  if (value === undefined || value === null || value === '') return [];
  const items = Array.isArray(value) ? value : String(value).split(',');
  return [...new Set(items.map((item) => String(item).trim()).filter((item) => item !== ''))];
};

const isPlainObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

module.exports = { apiUrl, toList, isPlainObject };
