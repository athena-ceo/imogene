/**
 * 
 */
package com.mothra.imogene.geneclass;

import java.awt.image.BufferedImage;
import java.awt.image.BufferedImageOp;

/**
 * A terminal that generates a texture
 * 
 * @author Harley Davis
 *
 */
public class Texture extends Gene {
	BufferedImageOp _op;

	/**
	 * @param nArgs
	 * @param geneClass
	 */
	public Texture(GeneClass geneClass, BufferedImageOp op) {
		super(0, geneClass);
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
		_op.filter(src, dest);
	}
	
	
}
