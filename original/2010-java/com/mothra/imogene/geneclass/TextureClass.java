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
public class TextureClass extends GeneClass {
	BufferedImageOp _op;

	/**
	 * @param minArgs
	 * @param maxArgs
	 * @param name
	 * @param des
	 */
	protected TextureClass(int minArgs, int maxArgs, String name, String des) {
		super(minArgs, maxArgs, name, des);
	}
	
	protected TextureClass(String name, String des) {
		this(0, 0, name, des);
	}
	
	public TextureClass(String name, String des, BufferedImageOp op) {
		this(name, des);
		_op = op;
	}
	
	/* (non-Javadoc)
	 * @see com.mothra.imogene.geneclass.GeneClass#makeGene()
	 */
	@Override
	public Gene makeGene() {
		return new Texture(this, _op);
	}

	/* (non-Javadoc)
	 * @see com.mothra.imogene.geneclass.GeneClass#evalImage(com.mothra.imogene.geneclass.Gene, java.awt.image.BufferedImage, int, int)
	 */
	@Override
	public void evalImage(Gene gene, BufferedImage image, int width, int height) {
		Texture bgene = (Texture)gene;
		bgene.evalImage(image, width, height);
	}

}
