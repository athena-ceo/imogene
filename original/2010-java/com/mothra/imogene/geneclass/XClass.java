/**
 * 
 */
package com.mothra.imogene.geneclass;

import javax.vecmath.Quat4d;

import com.mothra.imogene.*;

/**
 * @author Harley Davis
 *
 */
public class XClass extends GeneClass {
	
	public XClass() {
		super(0, 0, "X", "X parameter");
	}

	/* (non-Javadoc)
	 * @see com.mothra.imogene.geneclass.GeneClass#initializeRandom(com.mothra.imogene.geneclass.Gene)
	 */
	@Override
	public void initializeRandom(Evolution evo, Gene gene, int depth, int maxDepth) {
		// nothing to do.
	}

	/* (non-Javadoc)
	 * @see com.mothra.imogene.geneclass.GeneClass#eval(com.mothra.imogene.geneclass.Gene, int, int)
	 */
	@Override
	public int eval(Gene gene, int x, int y) {
		return x;
	}

	/* (non-Javadoc)
	 * @see com.mothra.imogene.geneclass.GeneClass#makeGene()
	 */
	@Override
	public Gene makeGene() {
		return new X(this);
	}

	/* (non-Javadoc)
	 * @see com.mothra.imogene.geneclass.GeneClass#evalARGB(com.mothra.imogene.geneclass.Gene, int, int)
	 */
	@Override
	public void evalARGB(Gene gene, int[] result, int x, int y, int width, int height) {
		int sx = Util.scale(x, width, GeneClass.MAX_ARGB);
		result[0] = sx;
		result[1] = sx;
		result[2] = sx;
		result[3] = GeneClass.MAX_ARGB;
	}

	/* (non-Javadoc)
	 * @see com.mothra.imogene.geneclass.GeneClass#evalQuat(com.mothra.imogene.geneclass.Gene, javax.vecmath.Quat4d, double, double, double, double)
	 */
	@Override
	public void evalQuat(Gene gene, Quat4d quat, double x, double y,
			double width, double height) {
		double val = x / width;
		quat.w = 1.0d; // alpha channel - always 1.0 for now.
		quat.x = val;
		quat.y = val;
		quat.z = val;
	}

}
