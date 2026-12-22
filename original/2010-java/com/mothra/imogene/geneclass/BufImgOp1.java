/**
 * 
 */
package com.mothra.imogene.geneclass;

import java.awt.image.BufferedImage;
import java.awt.image.BufferedImageOp;

/**
 * 1 argument buffered image - simple filters, possibly with parameters.
 * 
 * @author Harley Davis
 *
 */
public class BufImgOp1 extends Gene {
	
	BufferedImageOp _op;

	/**
	 * @param nArgs
	 * @param geneClass
	 */
	public BufImgOp1(GeneClass geneClass, BufferedImageOp op) {
		super(1, geneClass);
		_op = op;
	}
	
	public BufferedImageOp getBufferedImageOp() {
		return _op;
	}
	
	public void setBufferedImageOp(BufferedImageOp op) {
		_op = op;
	}

	/* (non-Javadoc)
	 * @see com.mothra.imogene.geneclass.Gene#evalImage(java.awt.image.BufferedImage, int, int)
	 */
	@Override
	public void evalImage(BufferedImage dest, int width, int height) {
		BufferedImage src = new BufferedImage(width, height, BufferedImage.TYPE_INT_ARGB);
		getArg(0).evalImage(src, width, height);
		_op.filter(src, dest);
	}
	
	

}
