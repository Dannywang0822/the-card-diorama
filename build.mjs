import * as esbuild from 'esbuild';
await esbuild.build({ entryPoints:['src/app.js'], bundle:true, format:'iife', minify:true, outfile:'app.bundle.js', loader:{'.json':'json'}, legalComments:'eof' });
console.log('built app.bundle.js');
