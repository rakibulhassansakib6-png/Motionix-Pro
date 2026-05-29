const path = require('path')
const webpack = require('webpack')

module.exports = (env, argv) => {
  const isDev = argv.mode === 'development'

  return {
    entry: {
      main: './src/index.js'
    },
    output: {
      path: path.resolve(__dirname, 'build'),
      filename: '[name].js',
      library: 'MotionixPro',
      libraryTarget: 'umd'
    },
    target: 'web',
    module: {
      rules: [{
        test: /\.jsx?$/,
        exclude: /node_modules/,
        resolve: {
          fullySpecified: false
        },
        use: {
          loader: 'babel-loader',
          options: {
            presets: ['@babel/preset-env'],
            plugins: ['@babel/plugin-transform-runtime']
          }
        }
      }]
    },
    resolve: {
      extensions: ['.js', '.jsx', '.json'],
      alias: {
        '@systems': path.resolve(__dirname, 'src/systems'),
        '@scripts': path.resolve(__dirname, 'scripts')
      },
    },
    externals: {
      csinterface: 'CSInterface',
      csevent: 'CSEvent'
    },
    plugins: [
      new webpack.DefinePlugin({
        'process.env.NODE_ENV': JSON.stringify(isDev ? 'development' : 'production')
      })
    ],
    devtool: isDev ? 'eval-source-map' : 'source-map',
    devServer: {
      port: 8080,
      hot: true,
      headers: { 'Access-Control-Allow-Origin': '*' }
    }
  }
}