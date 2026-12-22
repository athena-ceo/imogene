/**
 * 
 */
package com.mothra.imogene.geneclass;

import java.awt.image.BufferedImage;
import java.awt.image.BufferedImageOp;

/**
 * @author Harley Davis
 *
 */
public class BufImgOp1Class extends GeneClass {
	
	BufferedImageOp _op;

	/**
	 * @param minArgs
	 * @param maxArgs
	 * @param name
	 * @param des
	 */
	protected BufImgOp1Class(int minArgs, int maxArgs, String name, String des) {
		super(minArgs, maxArgs, name, des);
	}
	
	protected BufImgOp1Class(String name, String des) {
		this(1, 1, name, des);
	}
	
	public BufImgOp1Class(String name, String des, BufferedImageOp op) {
		this(name, des);
		_op = op;
	}
	
	/* (non-Javadoc)
	 * @see com.mothra.imogene.geneclass.GeneClass#makeGene()
	 */
	@Override
	public Gene makeGene() {
		return new BufImgOp1(this, _op);
	}

	/* (non-Javadoc)
	 * @see com.mothra.imogene.geneclass.GeneClass#evalImage(com.mothra.imogene.geneclass.Gene, java.awt.image.BufferedImage, int, int)
	 */
	@Override
	public void evalImage(Gene gene, BufferedImage image, int width, int height) {
		BufImgOp1 bgene = (BufImgOp1)gene;
		bgene.evalImage(image, width, height);
	}

	

}
