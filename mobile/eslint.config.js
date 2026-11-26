// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
  },
  {
    // O padrão do app é buscar dados no efeito e alternar o estado de loading,
    // o que a regra react-hooks/set-state-in-effect considera um anti-padrão.
    rules: {
      'react-hooks/set-state-in-effect': 'off',
    },
  },
]);
