/**
 * 
 */
package com.mothra.imogene.geneclass;

import java.awt.image.BufferedImage;
import java.awt.image.WritableRaster;

import com.mothra.imogene.Util;

/**
 * Average between 2 images, for each layer...
 * 
 * @author Harley Davis
 *
 */
public class Interpolate extends Gene {
	
	private int _mode;
	
	public Interpolate(GeneClass gc, int mode) {
		super(2, gc);
		_mode = mode;
	}

	/* (non-Javadoc)
	 * @see com.mothra.imogene.geneclass.Gene#evalImage(java.awt.image.BufferedImage, int, int)
	 */
	@Override
	public void evalImage(BufferedImage image, int width, int height) {
		BufferedImage image2 = new BufferedImage(width, height, BufferedImage.TYPE_INT_ARGB);
		Gene arg1 = getArg(0);
		Gene arg2 = getArg(1);
		arg1.evalImage(image, width, height);
		arg2.evalImage(image2, width, height);
		WritableRaster raster = image.getRaster();
		WritableRaster raster2 = image2.getRaster();
		int[] pixel = new int[4];
		int[] pixel2 = new int[4];
		for (int x = 0; x < width; x++) {
			for (int y = 0; y < height; y++) {
				raster.getPixel(x, y, pixel);
				raster2.getPixel(x, y, pixel2);
				switch (_mode) {
				case InterpolateClass.MODE_AVERAGE:
					for (int i = 0; i < 4; i++) {
						pixel[i] = (pixel[i] + pixel2[i]) / 2;
					}
				case InterpolateClass.MODE_MAX:
					for (int i = 0; i < 4; i++) {
						pixel[i] = Math.max(pixel[i], pixel2[i]);
					}
				case InterpolateClass.MODE_MIN:
					for (int i = 0; i < 4; i++) {
						pixel[i] = Math.min(pixel[i], pixel2[i]);
					}
				case InterpolateClass.MODE_RANDOM:
					if (Util.rnd(0, 1) == 1) {
						for (int i = 0; i < 4; i++) {
							pixel[i] = pixel2[i];
						}
					}
				}
				raster.setPixel(x, y, pixel);
			}
		}
	}

	
	

}
