/**
 * 
 */
package com.mothra.imogene.geneclass;

import java.awt.Graphics;
import java.awt.image.BufferedImage;

import javax.vecmath.Quat4d;

import com.mothra.imogene.*;

/**
 * @author Harley Davis
 *
 */
public class ConstantClass extends GeneClass {
	
	public ConstantClass() {
		super(0, 0, "Constant", "Constant value");
	}
	
	@Override
	public void initializeRandom(Evolution evo, Gene gene, int depth, int maxDepth) {
		Constant cgene = (Constant)gene;
		int[] argb = new int[GeneClass.VSIZE];
		for (int i = 0; i < GeneClass.VSIZE; i++) {
			argb[i] = Util.rnd(0, GeneClass.MAX_ARGB);
		}
		cgene.setARGB(argb);
	}

	@Override
	public int eval(Gene gene, int x, int y) {
		Constant cgene = (Constant)gene;
		return cgene.getData();
	}

	@Override
	public Gene makeGene() {
		return new Constant(this);
	}
	
	@Override
	public Gene copyGene(Gene from) {
		Constant result = new Constant(this);
		result.setARGB(((Constant)from).getARGB());
		return result;
	}

	/* (non-Javadoc)
	 * @see com.mothra.imogene.geneclass.GeneClass#evalARGB(com.mothra.imogene.geneclass.Gene, int[], int, int, int, int)
	 */
	@Override
	public void evalARGB(Gene gene, int[] argb, int x, int y, int width,
			int height) {
		Constant cg = (Constant)gene;
		cg.setFromARGB(argb);
	}

	/* (non-Javadoc)
	 * @see com.mothra.imogene.geneclass.GeneClass#evalQuat(com.mothra.imogene.geneclass.Gene, javax.vecmath.Quat4d, double, double, double, double)
	 */
	@Override
	public void evalQuat(Gene gene, Quat4d quat, double x, double y,
			double width, double height) {
		Constant cg = (Constant)gene;
		cg.setQuat(quat);
		
	}

	/* (non-Javadoc)
	 * @see com.mothra.imogene.geneclass.GeneClass#evalImage(com.mothra.imogene.geneclass.Gene, java.awt.image.BufferedImage, int, int)
	 */
	@Override
	public void evalImage(Gene gene, BufferedImage image, int width, int height) {
		Graphics g = image.getGraphics();
		Constant c = (Constant)gene;
		g.setColor(c.getColor());
		g.fillRect(0, 0, width, height);
	}
	
	

}
