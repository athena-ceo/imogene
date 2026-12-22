/**
 * 
 */
package com.mothra.imogene.geneclass;

import javax.vecmath.Quat4d;

/**
 * @author Harley Davis
 *
 */
public class SinClass extends GeneClass {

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
		quat.w = Math.sin(quat.w * Math.PI / 2);
		quat.x = Math.sin(quat.x * Math.PI / 2);
		quat.y = Math.sin(quat.y * Math.PI / 2);
		quat.z = Math.sin(quat.z * Math.PI / 2);
	}

	/* (non-Javadoc)
	 * @see com.mothra.imogene.geneclass.GeneClass#makeGene()
	 */
	@Override
	public Gene makeGene() {
		return new Sin(1, this);
	}
	
	public SinClass() {
		super(1, 1, "sin", "Sine of its argument");
	}

}
