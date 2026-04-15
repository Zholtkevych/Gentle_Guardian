const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Support TFLite model files
config.resolver.assetExts.push('tflite');

module.exports = config;
