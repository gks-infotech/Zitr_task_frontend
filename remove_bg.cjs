const fs = require('fs');
const path = require('path');

async function removeWhiteBackground() {
  try {
    const { Jimp } = require('jimp');
    
    const inputPath = path.join(__dirname, 'public', 'k_logo.png');
    const outputPath = path.join(__dirname, 'public', 'k_logo.png');
    
    const image = await Jimp.read(inputPath);
    
    image.scan(0, 0, image.bitmap.width, image.bitmap.height, function(x, y, idx) {
      const red = this.bitmap.data[idx + 0];
      const green = this.bitmap.data[idx + 1];
      const blue = this.bitmap.data[idx + 2];
      
      // Remove white and near-white pixels
      if (red > 210 && green > 210 && blue > 210) {
        this.bitmap.data[idx + 3] = 0; // set alpha to transparent
      }
    });
    
    const buf = await image.getBuffer('image/png');
    fs.writeFileSync(outputPath, buf);
    console.log('White background removed successfully!');
  } catch (err) {
    console.error('Error:', err.message);
    console.error(err.stack);
  }
}

removeWhiteBackground();
