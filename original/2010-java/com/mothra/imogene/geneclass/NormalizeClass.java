/**
 * 
 */
package com.mothra.imogene.geneclass;

import javax.vecmath.Quat4d;

/**
 * @author Harley Davis
 *
 */
public class NormalizeClass extends GeneClass {

	/* (non-Javadoc)
	 * @see com.mothra.imogene.geneclass.GeneClass#eval(com.mothra.imogene.geneclass.Gene, int, int)
	 */
	@Override
	public int eval(Gene gene, int x, int y) {
		return gene.getArg(0).eval(x, y);
	}

	/* (non-Javadoc)
	 * @see com.mothra.imogene.geneclass.GeneClass#evalQuat(com.mothra.imogene.geneclass.Gene, javax.vecmath.Quat4d, double, double, double, double)
	 */
	@Override
	public void evalQuat(Gene gene, Quat4d quat, double x, double y, double width, double height) {
		gene.getArg(0).evalQuat(quat, x, y, width, height);
		quat.normalize();
	}

	/* (non-Javadoc)
	 * @see com.mothra.imogene.geneclass.GeneClass#makeGene()
	 */
	@Override
	public Gene makeGene() {
		return new Normalize(1, this);
	}
	
	public NormalizeClass() {
		super(1, 1, "normalize", "Normalizes its argument");
	}

}
