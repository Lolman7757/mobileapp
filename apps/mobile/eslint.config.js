// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  { ignores: ['dist/*', '.expo/*'] },
  // i18next экспортирует и инстанс по умолчанию, и одноименные функции: это нормально.
  { rules: { 'import/no-named-as-default-member': 'off' } },
]);
