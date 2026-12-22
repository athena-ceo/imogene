/**
 * 
 */
package com.mothra.imogene.geneclass;

import java.awt.image.BufferedImage;

import javax.vecmath.Quat4d;

import com.mothra.imogene.ImagePool;
import com.mothra.imogene.Util;

/**
 * An image file...
 * 
 * @author Harley Davis
 *
 */
public class ImageFileClass extends GeneClass {
	
	private static final String DEFAULT_DIR = System.getProperty("user.home") + "\\Pictures";
	
	private ImagePool _ipool = new ImagePool();

	/* (non-Javadoc)
	 * @see com.mothra.imogene.geneclass.GeneClass#eval(com.mothra.imogene.geneclass.Gene, int, int)
	 */
	@Override
	public int eval(Gene gene, int x, int y) {
		// TODO Auto-generated method stub
		return gene.eval(x, y);
	}
	
	public void evalARGB(Gene gene, int[] argb, int x, int y, int width, int height) {
		gene.evalARGB(argb, x, y, width, height);
	}
	
	public void evalQuat(Gene gene, Quat4d quat, double x, double y,
			double width, double height) {
		gene.evalQuat(quat, x, y, width, height);
	}
	
	

	/* (non-Javadoc)
	 * @see com.mothra.imogene.geneclass.GeneClass#evalImage(com.mothra.imogene.geneclass.Gene, java.awt.image.BufferedImage, int, int)
	 */
	@Override
	public void evalImage(Gene gene, BufferedImage image, int width, int height) {
		gene.evalImage(image, width, height);
	}


	/* (non-Javadoc)
	 * @see com.mothra.imogene.geneclass.GeneClass#makeGene()
	 */
	@Override
	public Gene makeGene() {
		ImageFile gene = new ImageFile(_ipool.select(), this);
		//gene.initialize();
		return gene;
	}
	
	public ImageFileClass() {
		super(0, 0, "Image", "Image from a file");
		int nFiles = _ipool.addDirectory(DEFAULT_DIR, 1, true);
		if (nFiles == -1) {
			Util.error("Not a directory: " + DEFAULT_DIR);
		} else {
			System.out.println("ImageFileClass: added " + nFiles + " images. (" + _ipool.getTotal() + ")");
		}
	}
	
	public ImagePool getImagePool() {
		return _ipool;
	}
	

}
