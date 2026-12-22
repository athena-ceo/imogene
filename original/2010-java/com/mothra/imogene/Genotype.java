package com.mothra.imogene;

import com.mothra.imogene.geneclass.Gene;

public class Genotype {
	
	protected Gene _root;
	
	public Gene getRoot() {
		return _root;
	}
	
	public void setRoot(Gene g) {
		_root = g;
	}
	
	public void evalARGB(int[] argb, int x, int y, int maxX, int maxY) {
		_root.evalARGB(argb, x, y, maxX, maxY);
	}
	
	public String toString() {
		String res = "<Genotype ";
		if (_root == null) {
			res += "?? no root ??";
		} else {
			res += _root.toString();
		}
		res += " @" + hashCode() + ">";
		return res;
	}

	/**
	 * @return
	 */
	public String getFormula() {
		return _root.toString();
	}

}
