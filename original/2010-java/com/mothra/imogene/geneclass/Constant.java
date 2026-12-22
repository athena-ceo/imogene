/**
 * 
 */
package com.mothra.imogene.geneclass;

import java.awt.Color;
import java.text.DecimalFormat;

import javax.vecmath.Quat4d;

import com.mothra.imogene.Util;

/**
 * @author Harley Davis
 * 
 */
public class Constant extends Gene {

	
	int _alphaData;
	int _redData;
	int _blueData;
	int _greenData;
	int[] _argb = new int[4];
	Quat4d _quat = new Quat4d();
	DecimalFormat df = new DecimalFormat("#.###");
	Color _color = null;
	
	public int getData() {
		return _alphaData;
	}

	public int[] getARGB() {
		return _argb;
	}
	
	public Color getColor() {
		return _color;
	}

	public Constant(GeneClass gc) {
		super(0, gc);
	}

	public String toString() {
		StringBuffer result = new StringBuffer();
		if (_quatMode) {
			result.append("[" + df.format(_quat.w) + " " + df.format(_quat.x) + 
					" " + df.format(_quat.y) + " " + df.format(_quat.z) + "]");
		} else {
			result.append('[');
			for (int i = 0; i < _argb.length; i++) {
				result.append(df.format(_argb[i]));
				if (i < _argb.length - 1)
					result.append(' ');
			}
			result.append(']');
		}
		return new String(result);
	}

	/**
	 * @param argb
	 */
	public void setARGB(int[] argb) {
		_alphaData = argb[0];
		_redData = argb[1];
		_greenData = argb[2];
		_blueData = argb[3];
		_argb[0] = _alphaData;
		_argb[1] = _redData;
		_argb[2] = _greenData;
		_argb[3] = _blueData;
		_quat.set(Util.dscale(_alphaData), Util.dscale(_redData), Util.dscale(_greenData), Util.dscale(_blueData));
		_color = new Color(_redData, _greenData, _blueData, _alphaData);
	}

	/**
	 * @param argb
	 */
	public void setFromARGB(int[] argb) {
		argb[0] = _redData;
		argb[1] = _blueData;
		argb[2] = _greenData;
		argb[3] = _alphaData;
	}

	/**
	 * @param quat
	 */
	public void setQuat(Quat4d quat) {
		quat.set(_quat);
	}
	
	/* (non-Javadoc)
	 * @see com.mothra.imogene.geneclass.Gene#copy()
	 */
	@Override
	public Gene copy() {
		Constant result = (Constant) _geneClass.makeGene();
		result.setARGB(_argb);
		return result;
	}


}
