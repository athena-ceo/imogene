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
public class Filter extends Gene {
	
	int _filterRed = 0;
	int _filterGreen = 0;
	int _filterBlue = 0;
	boolean _quatMode = true;
	
	public Filter(int nArgs, GeneClass gc) {
		super(nArgs, gc);
		do {
			_filterRed = Util.rnd(0, 1);
			_filterGreen = Util.rnd(0, 1);
			_filterBlue = Util.rnd(0, 1);
		} while (_filterRed + _filterGreen + _filterBlue == 0);
	}
	
	public void evalARGB(int[] argb, int x, int y, int width, int height) {
		getArg(0).evalARGB(argb, x, y, width, height);
		argb[0] = _filterRed * argb[0];
		argb[1] = _filterGreen * argb[0];
		argb[2] = _filterBlue * argb[0];
	}
	
	public void evalQuat(Quat4d q, double x, double y, double width, double height) {
		getArg(0).evalQuat(q, x, y, width, height);
		q.x = (double)(_filterRed * q.x);
		q.y = (double)(_filterGreen * q.y);
		q.z = (double)(_filterBlue * q.z);
	}
	
	public String toString() {
		StringBuffer res = new StringBuffer("(filter ");
		if (_filterRed > 0) res.append("R");
		if (_filterGreen > 0) res.append("G");
		if (_filterBlue > 0) res.append("B");
		res.append(' ');
		res.append(getArg(0).toString());
		res.append(')');
		return new String(res);
	}
	
	

}
