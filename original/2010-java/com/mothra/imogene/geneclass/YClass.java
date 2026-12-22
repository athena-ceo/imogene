/**
 * 
 */
package com.mothra.imogene.geneclass;

import javax.vecmath.Quat4d;

import com.mothra.imogene.Util;

/**
 * @author Harley Davis
 *
 */
public class YClass extends GeneClass {
	
	public YClass() {
		super(0, 0, "Y", "The y parameter");
	}

	/* (non-Javadoc)
	 * @see com.mothra.imogene.geneclass.GeneClass#eval(com.mothra.imogene.geneclass.Gene, int, int)
	 */
	@Override
	public int eval(Gene gene, int x, int y) {
		return y;
	}
	
	/* (non-Javadoc)
	 * @see com.mothra.imogene.geneclass.GeneClass#evalARGB(com.mothra.imogene.geneclass.Gene, int, int)
	 */
	@Override
	public void evalARGB(Gene gene, int[] result, int x, int y, int width, int height) {
		int sy = Util.scale(y, height, GeneClass.MAX_ARGB);
		result[0] = sy;
		result[1] = sy;
		result[2] = sy;
		result[3] = GeneClass.MAX_ARGB;
	}
	
	/* (non-Javadoc)
	 * @see com.mothra.imogene.geneclass.GeneClass#evalQuat(com.mothra.imogene.geneclass.Gene, javax.vecmath.Quat4d, double, double, double, double)
	 */
	@Override
	public void evalQuat(Gene gene, Quat4d quat, double x, double y,
			double width, double height) {
		double val = y / height;
		quat.w = 1.0d; // alpha channel - always 1.0 for now.
		quat.x = val;
		quat.y = val;
		quat.z = val;
	}

	/* (non-Javadoc)
	 * @see com.mothra.imogene.geneclass.GeneClass#makeGene()
	 */
	@Override
	public Gene makeGene() {
		return new Y(this);
	}

	

}
