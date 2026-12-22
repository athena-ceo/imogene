/**
 * 
 */
package com.mothra.imogene.geneclass;

import java.awt.*;
import java.awt.geom.*;
import java.awt.image.*;
import java.io.*;

import javax.vecmath.Quat4d;

import com.mothra.imogene.FileImageCache;
import com.mothra.imogene.Util;

/**
 * @author Harley Davis
 *
 */
public class ImageFile extends Gene {
	
	private File _file;
	private BufferedImage _image;
	
	public ImageFile(File file, GeneClass gc) {
		super(0, gc);
		_file = file;
	}
	
	public File getFile() {
		return _file;
	}
	
	public void setFile(String fileName) {
		_file = new File(fileName);
	}
	
	public void initialize() {
		// create the image from the file...
		if (_image == null) {
			_image = FileImageCache.get(_file);
		}
	}
	
	public void finalize() {
		_image = null;
	}
	
	public int eval(int x, int y) {
		return _image.getRGB(x, y);
	}
	
	public void evalARGB(int[] argb, int x, int y, int width, int height) {
		int imgx = Util.scale(x, width, _image.getWidth());
		int imgy = Util.scale(y, height,_image.getHeight());
		int rgb = _image.getRGB(imgx, imgy);
		int alpha = ((rgb >> 24) & 0xff); 
	    int red = ((rgb >> 16) & 0xff); 
	    int green = ((rgb >> 8) & 0xff); 
	    int blue = ((rgb ) & 0xff);
	    argb[0] = red;
	    argb[1] = green;
	    argb[2] = blue;
	    argb[3] = alpha;
	}
	
	public void evalQuat(Quat4d quat, double x, double y, double width, double height) {
		int imgx = Util.scale(x, width, (double)_image.getWidth());
		int imgy = Util.scale(y, height, (double)_image.getHeight());
		int rgb = _image.getRGB(imgx, imgy);
		int alpha = ((rgb >> 24) & 0xff); 
	    int red = ((rgb >> 16) & 0xff); 
	    int green = ((rgb >> 8) & 0xff); 
	    int blue = ((rgb ) & 0xff);
	    double max = (double)GeneClass.MAX_ARGB;
	    quat.w = (double)alpha / max;
	    quat.x = (double)red / max;
	    quat.y = (double)green / max;
	    quat.z = (double)blue / max;
	}
	
	public void evalImage(BufferedImage dest, int width, int height) {
		if (_image == null) initialize();
		scale(_image, dest);
	}
	
	/**
	 * Draws bsrc into bdest, scaling according to bdest's size.
	 * 
	 * @param bsrc  Source image
	 * @param bdest  Destination image, size is fixed.
	 */
	public static void scale(BufferedImage bsrc, BufferedImage bdest) {
		int width = bdest.getWidth();
		int height = bdest.getHeight();
		Graphics2D g = bdest.createGraphics();
		AffineTransform at =
			AffineTransform.getScaleInstance((double)width/bsrc.getWidth(), (double)height/bsrc.getHeight());
		g.drawRenderedImage(bsrc,at);
	}

	public String toString() {
		return "[img " + _file.getName() + "]";
	}

	/* (non-Javadoc)
	 * @see com.mothra.imogene.geneclass.Gene#copy()
	 */
	@Override
	public Gene copy() {
		ImageFile result = new ImageFile(_file, _geneClass);
		result.initialize();
		return result;
	}
	
	public BufferedImage getImage() {
		if (_image == null) initialize();
		return _image;
	}
	
	public String getDescription() {
		return "Image from file: " + _file.getPath();
	}

}
